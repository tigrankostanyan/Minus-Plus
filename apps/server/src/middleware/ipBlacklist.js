'use strict';
const redis = require('../utils/redisClient');
const { logSecurityEvent, EVENT } = require('../utils/securityLogger');
const { isPrivateIP } = require('../security/trustProxy');

const ABUSE_WINDOW_SECONDS = 10 * 60;
const ABUSE_THRESHOLD = 25;
const BLOCK_SECONDS = 30 * 60;
const ABUSE_KEY_PREFIX = 'ipabuse:';
const BLOCK_KEY_PREFIX = 'ipblock:';

const abuseKey = (ip) => `${ABUSE_KEY_PREFIX}${ip}`;
const blockKey = (ip) => `${BLOCK_KEY_PREFIX}${ip}`;

function isBlockable(ip) {
  return Boolean(ip) && !isPrivateIP(ip);
}

async function recordAbuse(ip, reason) {
  if (!isBlockable(ip)) return;
  try {
    const key = abuseKey(ip);
    const strikes = await redis.incr(key);
    if (strikes === 1) {
      await redis.expire(key, ABUSE_WINDOW_SECONDS);
    }
    if (strikes >= ABUSE_THRESHOLD) {
      await redis.set(blockKey(ip), reason || 'abuse', { EX: BLOCK_SECONDS });
      await redis.del(key);
      logSecurityEvent(
        EVENT.SUSPICIOUS_ACTIVITY,
        { ip, details: { reason: 'ip_blocked', trigger: reason, strikes } },
        'warn',
      );
    }
  } catch {
    // Cache failure: fail open for the block list (availability over blocking).
  }
}

async function blockIp(ip, reason, ttlSeconds = BLOCK_SECONDS) {
  if (!isBlockable(ip)) return;
  try {
    await redis.set(blockKey(ip), reason || 'manual', { EX: ttlSeconds });
    logSecurityEvent(
      EVENT.SUSPICIOUS_ACTIVITY,
      { ip, details: { reason: 'ip_blocked', trigger: reason, manual: true } },
      'warn',
    );
  } catch {
  }
}

async function isBlocked(ip) {
  if (!isBlockable(ip)) return false;
  try {
    return Boolean(await redis.get(blockKey(ip)));
  } catch {
    // Fail open: a cache outage should not lock out every client.
    return false;
  }
}

function ipBlockGuard(req, res, next) {
  const ip = req.ip;
  isBlocked(ip)
    .then((blocked) => {
      if (!blocked) return next();
      logSecurityEvent(
        EVENT.SUSPICIOUS_ACTIVITY,
        { ip, details: { reason: 'blocked_ip_rejected' }, req },
        'warn',
      );
      res.status(403).json({
        status: 'fail',
        error: 'ip_blocked',
        message: 'Your address has been blocked due to abusive behaviour.',
      });
    })
    .catch(() => next());
}

module.exports = {
  ipBlockGuard,
  recordAbuse,
  blockIp,
  isBlocked,
  ABUSE_THRESHOLD,
  BLOCK_SECONDS,
};
