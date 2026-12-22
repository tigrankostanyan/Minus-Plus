'use strict';

const redis = require('../utils/redisClient');
const {
  sha256,
  generateSessionToken,
  generateSessionSig,
  buildFingerprint,
  buildLegacyFingerprint,
  timingSafeCompare,
} = require('./crypto');
const { logSecurityEvent, EVENT } = require('../utils/securityLogger');
const { notifyKickedOut } = require('./sse');
const {
  SESSION_TTL_SECONDS,
  SESSION_TTL_MS,
  IDLE_TIMEOUT_MS,
  getOAuthSession,
  cookieOpts,
  sessionKey,
  normalizeUserAgent,
  clearSessionCookies,
} = require('./session/helpers');
const {
  cleanupSessions,
  updateSessionActivity,
  slideSession,
  rotateSession,
  rotateIfDue,
} = require('./session/maintenance');

// Terminal reasons hard-delete the row; others keep it flagged invalid for client messaging.
const HARD_DELETE_REASONS = new Set(['manual_logout', 'suspicious', 'expired']);

async function createSessionAndSetCookies(user, req, res) {
  const userId = user.id;

  await getOAuthSession().invalidateAllForUser(userId, 'new_login');

  const oldSessions = await getOAuthSession().getRecentlyInvalidatedHashes(userId);
  for (const s of oldSessions) {
    await redis.del(sessionKey(s.sessionTokenHash)).catch(() => { });
  }

  const sessionToken = generateSessionToken();
  const sessionSig = generateSessionSig();
  const tokenHash = sha256(sessionToken);
  const fingerprint = buildFingerprint(
    req.ip,
    req.headers['user-agent'],
    sessionSig,
  );

  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await getOAuthSession().create({
    userId,
    sessionTokenHash: tokenHash,
    sessionSig,
    ipAddress: req.ip || '0.0.0.0',
    userAgent: normalizeUserAgent(req.headers['user-agent']),
    fingerprintHash: fingerprint,
    isValid: true,
    expiresAt,
  });

  const cachePayload = JSON.stringify({
    user_id: userId,
    session_sig: sessionSig,
    fingerprint_hash: fingerprint,
    expires_at: expiresAt.toISOString(),
    is_valid: true,
  });
  await redis.set(sessionKey(tokenHash), cachePayload, { EX: SESSION_TTL_SECONDS }).catch(() => { });

  // Both cookies are httpOnly so XSS cannot read session credentials.
  res.cookie('session_token', sessionToken, cookieOpts(req, { httpOnly: true }));
  res.cookie('session_sig', sessionSig, cookieOpts(req, { httpOnly: true }));

  notifyKickedOut(userId);

  logSecurityEvent(EVENT.SESSION_CREATED, {
    userId,
    ip: req.ip,
    userAgent: req.headers['user-agent'],
    req,
  });

  return { tokenHash, sessionSig, fingerprint, expiresAt };
}

// Reads from MySQL only so a failed Redis purge can never resurrect a destroyed session.
async function getSessionFromCookies(req) {
  const sessionToken = req.cookies?.['session_token'];
  if (!sessionToken || typeof sessionToken !== 'string') return null;

  const tokenHash = sha256(sessionToken);
  const { Op } = require('sequelize');

  const row = await getOAuthSession().findOne({
    where: {
      [Op.or]: [
        { sessionTokenHash: tokenHash },
        {
          previousTokenHash: tokenHash,
          previousValidUntil: { [Op.gt]: new Date() },
        },
      ],
    },
  });
  if (!row) return null;

  return {
    ...row.dataValues,
    user_id: row.userId,
    session_sig: row.sessionSig,
    fingerprint_hash: row.fingerprintHash,
    user_agent: row.userAgent,
    expires_at: row.expiresAt,
    last_used_at: row.lastUsedAt,
    rotated_at: row.rotatedAt,
    created_at: row.createdAt,
    is_valid: row.isValid,
    invalidation_reason: row.invalidationReason,
    // Always holds the row's current hash, even when matched via the rotation grace window.
    _tokenHash: row.sessionTokenHash,
    _viaGrace: row.sessionTokenHash !== tokenHash,
    _id: row.id,
  };
}

async function invalidateSession(tokenHash, reason = 'suspicious') {
  const OAuthSession = getOAuthSession();
  if (HARD_DELETE_REASONS.has(reason)) {
    const { Op } = require('sequelize');
    await OAuthSession.destroy({
      where: {
        [Op.or]: [{ sessionTokenHash: tokenHash }, { previousTokenHash: tokenHash }],
      },
    });
  } else {
    await OAuthSession.update(
      {
        isValid: false,
        invalidatedAt: new Date(),
        invalidationReason: reason,
      },
      { where: { sessionTokenHash: tokenHash } },
    );
  }
  await redis.del(sessionKey(tokenHash)).catch(() => { });
}

// Fails closed on lookup errors to protect long-lived streams (e.g. SSE).
async function revalidateSession({ sessionId, userId, roles }) {
  try {
    if (!sessionId) return { ok: false, reason: 'missing_session' };
    const row = await getOAuthSession().findByPk(sessionId);
    if (!row) return { ok: false, reason: 'session_not_found' };
    if (String(row.userId) !== String(userId)) return { ok: false, reason: 'user_mismatch' };
    if (!row.isValid) return { ok: false, reason: 'session_invalidated' };
    if (new Date() > new Date(row.expiresAt)) return { ok: false, reason: 'session_expired' };
    if (
      row.lastUsedAt &&
      Date.now() - new Date(row.lastUsedAt).getTime() > IDLE_TIMEOUT_MS
    ) {
      return { ok: false, reason: 'session_idle_expired' };
    }
    const user = await require('../models').models.User.findByPk(userId);
    if (!user) return { ok: false, reason: 'user_not_found' };
    if (user.disabledAt || user.deleted) return { ok: false, reason: 'account_suspended' };
    if (roles && !roles.includes(user.role)) return { ok: false, reason: 'role_lost' };
    return { ok: true };
  } catch (err) {
    console.error('[session] revalidation failed:', err?.message || err);
    return { ok: false, reason: 'revalidation_error' };
  }
}

async function revokeAllUserSessions(userId, reason = 'admin_action') {
  await getOAuthSession().invalidateAllForUser(userId, reason);
  notifyKickedOut(userId);

  const recent = await getOAuthSession().getRecentlyInvalidatedHashes(userId);
  for (const s of recent) {
    await redis.del(sessionKey(s.sessionTokenHash)).catch(() => { });
  }
}

function verifySessionBinding(req, session) {
  const sessionToken = req.cookies?.['session_token'];
  const sessionSig = req.cookies?.['session_sig'];
  if (!sessionToken || !sessionSig) {
    return { ok: false, reason: 'missing_cookies' };
  }
  if (!session) {
    return { ok: false, reason: 'session_not_found' };
  }
  if (!session.is_valid) {
    return { ok: false, reason: 'session_invalidated' };
  }
  if (new Date() > new Date(session.expires_at)) {
    return { ok: false, reason: 'session_expired' };
  }
  if (
    session.last_used_at &&
    Date.now() - new Date(session.last_used_at).getTime() > IDLE_TIMEOUT_MS
  ) {
    return { ok: false, reason: 'session_idle_expired' };
  }
  const presentedUA = normalizeUserAgent(req.headers['user-agent']);
  const storedUA = normalizeUserAgent(session.user_agent);
  if (presentedUA !== storedUA) {
    return { ok: false, reason: 'user_agent_mismatch' };
  }
  if (!timingSafeCompare(session.session_sig, sessionSig)) {
    return { ok: false, reason: 'sig_mismatch' };
  }
  const currentFingerprint = buildFingerprint(
    req.ip,
    req.headers['user-agent'],
    sessionSig,
  );
  const legacyFingerprint = buildLegacyFingerprint(
    req.ip,
    req.headers['user-agent'],
    sessionSig,
  );
  if (
    !timingSafeCompare(currentFingerprint, session.fingerprint_hash) &&
    !timingSafeCompare(legacyFingerprint, session.fingerprint_hash)
  ) {
    return { ok: false, reason: 'fingerprint_mismatch' };
  }
  return { ok: true, currentFingerprint };
}

module.exports = {
  SESSION_TTL_SECONDS,
  SESSION_TTL_MS,
  IDLE_TIMEOUT_MS,
  normalizeUserAgent,
  createSessionAndSetCookies,
  getSessionFromCookies,
  verifySessionBinding,
  invalidateSession,
  revalidateSession,
  cleanupSessions,
  revokeAllUserSessions,
  updateSessionActivity,
  slideSession,
  rotateSession,
  rotateIfDue,
  clearSessionCookies,
  sessionKey,
};
