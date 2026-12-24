"use strict";

const crypto = require("crypto");
const AppError = require("../../utils/appError");
const { publicUrl } = require("../../utils/publicUrl");

const RESET_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_EMAILS_PER_HOUR = 3;
const EMAIL_RATE_WINDOW_MS = 60 * 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;
const MIN_RESET_RESPONSE_MS =
  Number(process.env.PASSWORD_RESET_MIN_RESPONSE_MS) || 160;
const TOKEN_HEX_RE = /^[a-f0-9]{64}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getHmacSecret() {
  const base = process.env.JWT_SECRET || process.env.CSRF_SECRET;
  if (!base || base.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "JWT_SECRET or CSRF_SECRET (>=32 chars) must be configured in production",
      );
    }
    return "dev-only-password-reset-hmac-secret-do-not-use-in-prod";
  }
  return crypto
    .createHash("sha256")
    .update(`password-reset-hmac:${base}`)
    .digest("hex");
}

function hashResetToken(rawToken) {
  return crypto
    .createHash("sha256")
    .update(String(rawToken || "").trim())
    .digest("hex");
}

function hashResetCode(userId, email, tokenHash, code) {
  return crypto
    .createHmac("sha256", getHmacSecret())
    .update(
      `password-reset:${userId}:${String(email).toLowerCase()}:${tokenHash}:${code}`,
    )
    .digest("hex");
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function maskEmail(email) {
  const [local = "", domain = ""] = String(email || "").split("@");
  if (!domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"*".repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

function buildResetUrl(rawToken) {
  const pathname = `/admin/reset-password?token=${encodeURIComponent(rawToken)}`;
  if (!process.env.FRONTEND_URL && !process.env.CLIENT_URL && process.env.NODE_ENV === "test") {
    return `http://localhost:5000${pathname}`;
  }
  return publicUrl(pathname);
}

async function padResponseTime(startedAt, minMs = MIN_RESET_RESPONSE_MS) {
  const elapsed = Date.now() - startedAt;
  const remaining = minMs - elapsed;
  if (remaining > 0) {
    await new Promise((resolve) => setTimeout(resolve, remaining));
  }
}

function toTokenStateError(status) {
  if (status === "expired") {
    return new AppError(
      "Հղման 10 րոպե ժամկետը լրացել է։ Պահանջեք նոր հղում։",
      410,
      "RESET_LINK_EXPIRED",
    );
  }
  if (status === "consumed") {
    return new AppError(
      "Այս վերականգնման հղումն արդեն օգտագործվել է։",
      410,
      "RESET_LINK_USED",
    );
  }
  if (status === "locked") {
    return new AppError(
      "Սխալ փորձերի սահմանաչափը սպառվել է։ Խնդրում ենք նոր վերականգնման հղում պահանջել։",
      429,
      "RESET_CODE_LOCKED",
    );
  }
  return new AppError(
    "Վերականգնման հղումն անվավեր է կամ այլևս չի գործում։",
    400,
    "RESET_LINK_INVALID",
  );
}

module.exports = {
  RESET_TTL_MS,
  RESEND_COOLDOWN_MS,
  MAX_EMAILS_PER_HOUR,
  EMAIL_RATE_WINDOW_MS,
  MAX_CODE_ATTEMPTS,
  MIN_RESET_RESPONSE_MS,
  TOKEN_HEX_RE,
  EMAIL_REGEX,
  hashResetToken,
  hashResetCode,
  timingSafeHexEqual,
  maskEmail,
  buildResetUrl,
  padResponseTime,
  toTokenStateError,
};
