"use strict";

const crypto = require("crypto");
const { isHttpsRequest } = require("../../constants/session");

const CSRF_COOKIE_NAME = "_csrf";
const CSRF_TOKEN_HEADER = "x-csrf-token";
const CSRF_TOKEN_MAX_AGE_MS = 1 * 60 * 60 * 1000;
const CSRF_COOKIE_MAX_AGE_MS = CSRF_TOKEN_MAX_AGE_MS;
const SEP = ".";
const MIN_SECRET_LENGTH = 32;
const CSRF_KEY_LABEL = "plus-minus:csrf:v1";

// Derives a CSRF-specific subkey so the JWT signing key is never reused directly.
function deriveCsrfKey(baseSecret) {
  return crypto.createHmac("sha256", baseSecret).update(CSRF_KEY_LABEL).digest();
}

function getCsrfSecret() {
  const dedicated = process.env.CSRF_SECRET;
  if (dedicated) {
    if (dedicated.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `[CSRF] CSRF_SECRET must be at least ${MIN_SECRET_LENGTH} characters long.`,
      );
    }
    return dedicated;
  }
  const fallback = process.env.JWT_SECRET;
  if (!fallback) {
    throw new Error(
      "[CSRF] Neither CSRF_SECRET nor JWT_SECRET is set. " +
        "Set at least one in your environment variables.",
    );
  }
  // Fail closed when the fallback secret is too weak for key separation.
  if (fallback.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `[CSRF] JWT_SECRET (used as the CSRF fallback secret) must be at least ` +
        `${MIN_SECRET_LENGTH} characters long. Set a dedicated CSRF_SECRET.`,
    );
  }
  if (!getCsrfSecret._warned) {
    getCsrfSecret._warned = true;
    console.warn(
      "[CSRF] CSRF_SECRET is not set; using a domain-separated subkey derived " +
        "from JWT_SECRET. Set a dedicated CSRF_SECRET (min 32 chars) in production.",
    );
  }
  return deriveCsrfKey(fallback);
}

// Token format: <nonceHex>.<issuedAtBase36>.<hmacHex>
function generateToken() {
  const secret = getCsrfSecret();
  const nonce = crypto.randomBytes(32).toString("hex");
  const issuedAt = Date.now().toString(36);
  const payload = `${nonce}${SEP}${issuedAt}`;
  const hmac = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}${SEP}${hmac}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") {
    return { valid: false, reason: "missing" };
  }
  const parts = token.split(SEP);
  if (parts.length !== 3) {
    return { valid: false, reason: "malformed" };
  }
  const [nonce, issuedAtB36, providedHmac] = parts;
  let expectedHmac;
  try {
    const secret = getCsrfSecret();
    const payload = `${nonce}${SEP}${issuedAtB36}`;
    expectedHmac = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  } catch {
    return { valid: false, reason: "config_error" };
  }
  if (
    typeof providedHmac !== "string" ||
    providedHmac.length !== expectedHmac.length ||
    !/^[0-9a-f]+$/i.test(providedHmac)
  ) {
    return { valid: false, reason: "invalid_signature" };
  }
  let match = false;
  try {
    match = crypto.timingSafeEqual(
      Buffer.from(expectedHmac, "hex"),
      Buffer.from(providedHmac, "hex"),
    );
  } catch {
    return { valid: false, reason: "comparison_error" };
  }
  if (!match) {
    return { valid: false, reason: "invalid_signature" };
  }
  const issuedAt = parseInt(issuedAtB36, 36);
  if (isNaN(issuedAt) || Date.now() - issuedAt > CSRF_TOKEN_MAX_AGE_MS) {
    return { valid: false, reason: "expired" };
  }
  return { valid: true };
}

function buildCookieOptions(req) {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: false, // JS must read it for the double-submit pattern.
    // Set Secure only over real HTTPS so plain-HTTP local dev does not drop the cookie.
    secure: isHttpsRequest(req),
    sameSite: isProduction ? "strict" : "lax",
    maxAge: CSRF_COOKIE_MAX_AGE_MS,
    path: "/",
  };
}

function setCsrfCookie(res, token, req) {
  res.cookie(CSRF_COOKIE_NAME, token, buildCookieOptions(req));
}

module.exports = {
  CSRF_COOKIE_NAME,
  CSRF_TOKEN_HEADER,
  generateToken,
  verifyToken,
  setCsrfCookie,
};
