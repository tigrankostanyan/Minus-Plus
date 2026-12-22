"use strict";

const crypto = require("crypto");
const AppError = require("../utils/appError");
const {
  CSRF_COOKIE_NAME,
  CSRF_TOKEN_HEADER,
  generateToken,
  verifyToken,
  setCsrfCookie,
} = require("./csrf/token");

const CSRF_SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const DEV_LOCAL_ORIGIN_RE =
  /^http:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/i;

function generateCsrfToken(req, res, next) {
  if (res.locals.csrfToken) {
    return next();
  }
  const existing = req.cookies?.[CSRF_COOKIE_NAME];
  if (existing) {
    const check = verifyToken(existing);
    if (check.valid) {
      res.locals.csrfToken = existing;
      return next();
    }
  }
  const token = generateToken();
  setCsrfCookie(res, token, req);
  res.locals.csrfToken = token;
  next();
}

function normalizeOrigin(value) {
  return String(value || "")
    .trim()
    .replace(/\/+$/, "")
    .toLowerCase();
}

function getAllowedOrigins(req) {
  const allowed = [
    "https://plusminus.am",
    "https://www.plusminus.am",
    process.env.CLIENT_URL,
    process.env.ADMIN_URL,
    process.env.FRONTEND_URL,
    process.env.SERVER_URL,
  ]
    .filter(Boolean)
    .map(normalizeOrigin);
  const host = req.get?.("host");
  if (host) {
    allowed.push(`https://${host}`.toLowerCase());
    if (process.env.NODE_ENV !== "production") {
      allowed.push(`http://${host}`.toLowerCase());
    }
  }
  return allowed;
}

function checkTrustedOrigin(req) {
  const origin = req.get?.("origin");
  if (origin) {
    // Reject opaque "null" origins from sandboxed frames.
    if (normalizeOrigin(origin) === "null") {
      return { ok: false, reason: "opaque_origin" };
    }
    const normalized = normalizeOrigin(origin);
    if (!getAllowedOrigins(req).includes(normalized)) {
      if (process.env.NODE_ENV !== "production" && DEV_LOCAL_ORIGIN_RE.test(normalized)) {
        return { ok: true };
      }
      return { ok: false, reason: "origin_not_allowed" };
    }
    return { ok: true };
  }
  // Fall back to Fetch Metadata when Origin is absent.
  if (req.get?.("sec-fetch-site") === "cross-site") {
    return { ok: false, reason: "cross_site_fetch" };
  }
  return { ok: true };
}

function csrfProtection(req, res, next) {
  if (CSRF_SAFE_METHODS.has(req.method)) {
    return next();
  }
  const originCheck = checkTrustedOrigin(req);
  if (!originCheck.ok) {
    return next(
      new AppError(
        "Request origin is not allowed. Please refresh the page.",
        403,
        "CSRF_UNTRUSTED_ORIGIN",
      ),
    );
  }
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  // Accept header/body only; query-string tokens leak into logs and referrers.
  const requestToken = req.headers[CSRF_TOKEN_HEADER] || req.body?._csrf;
  if (!cookieToken) {
    return next(
      new AppError(
        "CSRF cookie missing. Please refresh the page.",
        403,
        "CSRF_COOKIE_MISSING",
      ),
    );
  }
  if (!requestToken) {
    return next(
      new AppError(
        "CSRF token missing in request. Please refresh the page.",
        403,
        "CSRF_FORM_MISSING",
      ),
    );
  }
  let tokensMatch = false;
  try {
    const a = Buffer.from(cookieToken, "utf8");
    const b = Buffer.from(requestToken, "utf8");
    // Pad the shorter buffer so timingSafeEqual compares equal lengths without leaking length early.
    const len = Math.max(a.length, b.length);
    const aBuf = Buffer.concat([a, Buffer.alloc(len - a.length)]);
    const bBuf = Buffer.concat([b, Buffer.alloc(len - b.length)]);
    tokensMatch = a.length === b.length && crypto.timingSafeEqual(aBuf, bBuf);
  } catch {
    return next(
      new AppError(
        "CSRF validation error. Please refresh the page.",
        403,
        "CSRF_ERROR",
      ),
    );
  }
  if (!tokensMatch) {
    return next(
      new AppError(
        "CSRF token mismatch. Please refresh the page.",
        403,
        "CSRF_MISMATCH",
      ),
    );
  }
  const verification = verifyToken(cookieToken);
  if (!verification.valid) {
    const codeMap = {
      expired: "CSRF_EXPIRED",
      invalid_signature: "CSRF_INVALID",
      malformed: "CSRF_MALFORMED",
    };
    return next(
      new AppError(
        "CSRF token invalid. Please refresh the page.",
        403,
        codeMap[verification.reason] || "CSRF_INVALID",
      ),
    );
  }
  next();
}

function csrfErrorHandler(err, req, res, next) {
  if (!err.code?.startsWith("CSRF")) return next(err);
  if (err.code === "CSRF_UNTRUSTED_ORIGIN") {
    return res.status(403).json({
      status: "error",
      code: err.code,
      message: err.message,
    });
  }
  const newToken = generateToken();
  setCsrfCookie(res, newToken, req);
  res.status(403).json({
    status: "error",
    code: err.code,
    message: err.message,
    csrfToken: newToken,
  });
}

module.exports = {
  csrfProtection,
  csrfErrorHandler,
  generateCsrfToken,
  generateToken,
  verifyToken,
  CSRF_COOKIE_NAME,
  CSRF_TOKEN_HEADER,
};
