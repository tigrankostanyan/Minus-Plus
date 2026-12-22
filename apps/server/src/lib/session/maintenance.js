'use strict';

const redis = require('../../utils/redisClient');
const { sha256, generateSessionToken } = require('../crypto');
const { logSecurityEvent, EVENT } = require('../../utils/securityLogger');
const {
  SESSION_TTL_SECONDS,
  SESSION_TTL_MS,
  getOAuthSession,
  cookieOpts,
  sessionKey,
} = require('./helpers');

// Old token stays valid briefly after rotation so parallel in-flight SPA requests do not 401.
const ROTATE_EVERY_MS = 15 * 60 * 1000;
const ROTATE_GRACE_MS = 30 * 1000;

const ACTIVITY_THROTTLE_MS = 2 * 60 * 1000;
const ACTIVITY_CACHE_MAX_SIZE = 5000;
const _lastActivityWriteAt = new Map();

const SLIDE_THRESHOLD_MS = 24 * 60 * 60 * 1000;

async function cleanupSessions() {
  const { Op } = require('sequelize');
  const day = 24 * 60 * 60 * 1000;
  return getOAuthSession().destroy({
    where: {
      [Op.or]: [
        { expiresAt: { [Op.lt]: new Date(Date.now() - day) } },
        { isValid: false, invalidatedAt: { [Op.lt]: new Date(Date.now() - 30 * day) } },
      ],
    },
  });
}

// Throttled to once every 2 minutes per session to avoid MySQL write amplification.
async function updateSessionActivity(tokenHash) {
  const nowMs = Date.now();
  const prevMs = _lastActivityWriteAt.get(tokenHash) || 0;
  if (nowMs - prevMs < ACTIVITY_THROTTLE_MS) {
    return;
  }
  if (_lastActivityWriteAt.size >= ACTIVITY_CACHE_MAX_SIZE) {
    for (const [k, ts] of _lastActivityWriteAt.entries()) {
      if (nowMs - ts >= ACTIVITY_THROTTLE_MS) _lastActivityWriteAt.delete(k);
    }
    if (_lastActivityWriteAt.size >= ACTIVITY_CACHE_MAX_SIZE) {
      _lastActivityWriteAt.clear();
    }
  }
  _lastActivityWriteAt.set(tokenHash, nowMs);

  const now = new Date(nowMs);
  await getOAuthSession().update(
    { lastUsedAt: now },
    { where: { sessionTokenHash: tokenHash, isValid: true } },
  );
  await redis.expire(sessionKey(tokenHash), SESSION_TTL_SECONDS).catch(() => { });
}

// Cookies are updated synchronously before headers send; storage updates run in the background.
function slideSession(req, res, session, tokenHash, sessionSig) {
  const currentExpiry = new Date(session.expires_at).getTime();
  if (SESSION_TTL_MS - (currentExpiry - Date.now()) < SLIDE_THRESHOLD_MS) {
    return Promise.resolve(false);
  }
  const sessionToken = req.cookies?.['session_token'];
  if (!sessionToken) return Promise.resolve(false);

  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  if (!res.headersSent) {
    res.cookie('session_token', sessionToken, cookieOpts(req, { httpOnly: true }));
    res.cookie('session_sig', sessionSig, cookieOpts(req, { httpOnly: true }));
  }
  session.expires_at = expiresAt.toISOString();

  return getOAuthSession()
    .update({ expiresAt }, { where: { sessionTokenHash: tokenHash, isValid: true } })
    .then(async () => {
      const key = sessionKey(tokenHash);
      const cached = await redis.get(key).catch(() => null);
      if (!cached) return true;
      const parsed = JSON.parse(cached);
      parsed.expires_at = expiresAt.toISOString();
      delete parsed._tokenHash;
      await redis.set(key, JSON.stringify(parsed), { EX: SESSION_TTL_SECONDS }).catch(() => { });
      return true;
    });
}

async function rotateSession(req, res) {
  const sessionToken = req.cookies?.['session_token'];
  if (!sessionToken) return false;

  const oldTokenHash = sha256(sessionToken);
  const newToken = generateSessionToken();
  const newHash = sha256(newToken);

  const now = new Date();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  // Compare-and-swap on the current hash so only one racing rotation wins; sig stays unchanged for grace requests.
  const [rowsAffected] = await getOAuthSession().update(
    {
      sessionTokenHash: newHash,
      previousTokenHash: oldTokenHash,
      previousValidUntil: new Date(now.getTime() + ROTATE_GRACE_MS),
      rotatedAt: now,
      lastUsedAt: now,
      expiresAt,
    },
    { where: { sessionTokenHash: oldTokenHash, isValid: true } },
  );

  if (rowsAffected === 0) return false;

  await redis.del(sessionKey(oldTokenHash)).catch(() => { });
  res.cookie('session_token', newToken, cookieOpts(req, { httpOnly: true }));

  logSecurityEvent(EVENT.TOKEN_ROTATED, {
    userId: req.user?.id,
    ip: req.ip,
    userAgent: req.headers['user-agent'],
    req,
  });

  return true;
}

async function rotateIfDue(req, res, session) {
  // Grace-window requests must not trigger a second rotation.
  if (session._viaGrace) return false;
  const last = new Date(session.rotated_at || session.created_at).getTime();
  if (!last || Date.now() - last < ROTATE_EVERY_MS) return false;
  return rotateSession(req, res).catch(() => false);
}

module.exports = {
  cleanupSessions,
  updateSessionActivity,
  slideSession,
  rotateSession,
  rotateIfDue,
};
