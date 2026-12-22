'use strict';

const { authCookieOptions, IDLE_TIMEOUT_MS } = require('../../constants/session');

// Lazy getter breaks the models/index -> rateLimiter -> session require cycle.
function getOAuthSession() {
  return require('../../models').models.OAuthSession;
}

// Redis TTL matches the cookie MaxAge: 10 days, in seconds.
const SESSION_TTL_SECONDS = 10 * 24 * 60 * 60;
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

function cookieOpts(req, overrides = {}) {
  return authCookieOptions(req, {
    maxAge: SESSION_TTL_MS,
    ...overrides,
  });
}

function sessionKey(tokenHash) {
  return `session:${tokenHash}`;
}

// Same normalization on write and compare so the strict UA check is stable.
function normalizeUserAgent(ua) {
  return String(ua || '').trim().substring(0, 512);
}

function clearSessionCookies(res, req) {
  const base = authCookieOptions(req);
  res.clearCookie('session_token', { ...base, httpOnly: true });
  res.clearCookie('session_sig', { ...base, httpOnly: true });
}

module.exports = {
  SESSION_TTL_SECONDS,
  SESSION_TTL_MS,
  IDLE_TIMEOUT_MS,
  getOAuthSession,
  cookieOpts,
  sessionKey,
  normalizeUserAgent,
  clearSessionCookies,
};
