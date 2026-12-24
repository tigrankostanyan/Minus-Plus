'use strict';
const DB        = require('../models');
const redis     = require('../utils/redisClient');
const { sha256 }             = require('../lib/crypto');
const { invalidateSession, clearSessionCookies } = require('../lib/session');
const { logSecurityEvent, EVENT } = require('../utils/securityLogger');
const { buildLimiter, isInternalSsrRequest }       = require('../utils/limiter');
const { recordAbuse, blockIp } = require('./ipBlacklist');

const { Op } = DB.Sequelize;

const getLoginAttempts = () => DB.models.LoginAttempt;

// General limiter: 600 req/min per IP so 15-20 concurrent users on a shared NAT/Wi-Fi IP can browse smoothly.
const generalLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max:      600,
  skip:     isInternalSsrRequest,
  escalateAbuse: false,
  message:  'Too many requests. Please try again in a minute.',
});

function loginAttemptGuard(identifierPath) {
  return async (req, res, next) => {
    let identifier = req.ip;
    if (identifierPath) {
      const parts = identifierPath.split('.');
      let val = req;
      for (const p of parts) val = val?.[p];
      if (val && typeof val === 'string') {
        identifier = val.toLowerCase().trim();
      }
    }

    const WINDOW_MS         = 15 * 60 * 1000;
    const MAX_FAILS         = 3;
    const GLOBAL_MAX_FAILS  = 20;
    const KNOWN_IP_TTL_MS   = 30 * 24 * 60 * 60 * 1000;
    const cutoff            = new Date(Date.now() - WINDOW_MS);

    const LoginAttempt = getLoginAttempts();
    if (!LoginAttempt) return next();

    const lastSuccess = await LoginAttempt.findOne({
      where: { identifier, success: true, attemptedAt: { [Op.gte]: cutoff } },
      order: [['attemptedAt', 'DESC']],
      attributes: ['attemptedAt'],
    }).catch(() => null);

    const failWhere = {
      identifier,
      success: false,
      attemptedAt: lastSuccess?.attemptedAt
        ? { [Op.gt]: new Date(lastSuccess.attemptedAt) }
        : { [Op.gte]: cutoff },
    };

    const failCount = await LoginAttempt.count({
      where: { ...failWhere, ipAddress: req.ip },
    }).catch(() => 0);

    let globalFailCount = 0;
    let isKnownGoodIp = false;
    if (failCount < MAX_FAILS) {
      // Cap failures across all IPs so rotating addresses cannot bypass lockout,
      // without letting distributed attacker IPs lock out a known admin IP.
      globalFailCount = await LoginAttempt.count({
        where: failWhere,
      }).catch(() => 0);
      if (globalFailCount >= GLOBAL_MAX_FAILS) {
        const knownLogin = await LoginAttempt.findOne({
          where: {
            identifier,
            ipAddress: req.ip,
            success: true,
            attemptedAt: { [Op.gte]: new Date(Date.now() - KNOWN_IP_TTL_MS) },
          },
          attributes: ['id'],
        }).catch(() => null);
        isKnownGoodIp = Boolean(knownLogin);
      }
    }

    if (failCount >= MAX_FAILS || (globalFailCount >= GLOBAL_MAX_FAILS && !isKnownGoodIp)) {
      logSecurityEvent(EVENT.LOGIN_ATTEMPT_BLOCKED, {
        ip:        req.ip,
        details:   {
          identifier: identifier.substring(0, 64),
          failCount,
          globalFailCount,
          scope: failCount >= MAX_FAILS ? 'account_address' : 'account_global',
        },
        req,
      }, 'warn');
      return res.status(429).json({
        status:  'fail',
        error:   'too_many_attempts',
        code:    'LOGIN_LOCKED',
        resetSent: false,
        message: 'Չափազանց շատ սխալ փորձեր։ Ստուգեք էլ․ փոստը կամ փորձեք 15 րոպեից։',
        retryAfter: WINDOW_MS / 1000,
      });
    }

    req._loginIdentifier = identifier;
    req._loginFailCount = failCount;
    req._loginMaxFails = MAX_FAILS;
    req.recordLoginSuccess = () => _recordAttempt(LoginAttempt, identifier, req.ip, true);
    req.recordLoginFailure = () => _recordAttempt(LoginAttempt, identifier, req.ip, false);

    next();
  };
}

async function _recordAttempt(model, identifier, ip, success) {
  // IPs stay verbatim here; the redaction rule covers logs, not this security record.
  await model.create({ identifier, ipAddress: ip, success }).catch(() => {});
}

const BLOCKED_UA_PATTERNS = [
  'python-requests',
  'python-urllib',
  'go-http-client',
  'curl/',
  'wget/',
  'libwww-perl',
  'scrapy',
  'httpie',
  'okhttp',
  'java/',
  'apache-httpclient',
  'axios/', // legitimate browser axios sends its own UA — block raw CLI axios
  'node-fetch',
  'undici',
  'got/',
  'superagent',
  'ruby',
  'perl/',
  'perl5',
  'masscan',
  'nikto',
  'sqlmap',
  'zgrab',
  'nuclei',
];

// Unambiguous attack tooling: a single hit blocks the IP outright.
const MALICIOUS_UA_PATTERNS = [
  'sqlmap',
  'nikto',
  'masscan',
  'zgrab',
  'nuclei',
];

function botDetector(req, res, next) {
  const cleanPath = (req.originalUrl || '').split('?')[0];
  if (cleanPath === '/api/v1/health' || req.path === '/v1/health') {
    return next();
  }
  const ua = (req.headers['user-agent'] || '').trim();

  if (!ua) {
    logSecurityEvent(EVENT.BOT_DETECTED, {
      ip: req.ip,
      details: { reason: 'missing_ua', ua: '' },
      req,
    }, 'warn');
    recordAbuse(req.ip, 'bot:missing_ua').catch(() => {});
    return res.status(403).json({
      status:  'fail',
      error:   'bot_detected',
      message: 'Automated requests are not allowed.',
    });
  }

  const lower = ua.toLowerCase();
  const matched = BLOCKED_UA_PATTERNS.find((p) => lower.includes(p.toLowerCase()));
  if (matched) {
    const malicious = MALICIOUS_UA_PATTERNS.includes(matched);
    logSecurityEvent(EVENT.BOT_DETECTED, {
      ip: req.ip,
      details: { reason: 'blocked_ua', pattern: matched, ua: ua.substring(0, 200) },
      req,
    }, 'warn');
    if (malicious) {
      blockIp(req.ip, `malicious_ua:${matched}`).catch(() => {});
    } else {
      recordAbuse(req.ip, `bot:${matched}`).catch(() => {});
    }
    return res.status(403).json({
      status:  'fail',
      error:   'bot_detected',
      message: 'Automated requests are not allowed.',
    });
  }

  next();
}

async function suspiciousSessionDetector(req, res, next) {
  const sessionToken = req.cookies?.['session_token'];
  if (!sessionToken) return next();

  const tokenHash = sha256(sessionToken);
  const redisKey  = `sess_ips:${tokenHash}`;
  const now       = Date.now();
  const windowMs  = 60_000;

  try {
    await redis.zAdd(redisKey, [{ score: now, value: req.ip }]);
    await redis.expire(redisKey, 120);

    await redis.zRemRangeByScore(redisKey, '-inf', now - windowMs);

    const distinctIPs = await redis.zCard(redisKey);

    if (distinctIPs >= 2) {
      await invalidateSession(tokenHash, 'suspicious').catch(() => {});
      await redis.del(redisKey).catch(() => {});

      logSecurityEvent(EVENT.SUSPICIOUS_ACTIVITY, {
        ip:      req.ip,
        details: { reason: 'multi_ip_session', distinctIPs, tokenHashPrefix: tokenHash.substring(0, 12) },
        req,
      }, 'warn');

      clearSessionCookies(res, req);

      return res.status(401).json({
        status:  'fail',
        error:   'suspicious_session',
        message: 'Your session was detected from multiple locations and has been invalidated for your security.',
      });
    }
  } catch (_) {
    // Redis error: never block a legitimate request over monitoring.
  }

  next();
}

module.exports = {
  generalLimiter,
  loginAttemptGuard,
  botDetector,
  suspiciousSessionDetector,
};
