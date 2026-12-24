"use strict";

const crypto = require("crypto");
const AppError = require("../../utils/appError");
const Email = require("../../utils/Email");
const {
  createSessionAndSetCookies,
  revokeAllUserSessions,
} = require("../../lib/session");
const { logSecurityEvent, EVENT } = require("../../utils/securityLogger");
const DB = require("../../models");
const { findUserWithFilesById } = require("./authHelpers.service");
const { invalidatePendingResetsForUser } = require("./passwordReset.service");
const { verifyAndConsumeTotp } = require("../mfa/mfaVerification.service");

const { EmailChangeRequest } = DB.models;
const { Op } = DB.Sequelize;

const CODE_TTL_MS = 10 * 60 * 1000;
const VERIFIED_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getHmacSecret() {
  const base = process.env.JWT_SECRET || process.env.CSRF_SECRET;
  if (!base || base.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "JWT_SECRET or CSRF_SECRET (>=32 chars) must be configured in production",
      );
    }
    return "dev-only-email-change-hmac-secret-do-not-use-in-prod";
  }
  return crypto
    .createHash("sha256")
    .update(`email-change-hmac:${base}`)
    .digest("hex");
}

function hashEmailCode(userId, oldEmail, code) {
  return crypto
    .createHmac("sha256", getHmacSecret())
    .update(`email-change:${userId}:${String(oldEmail).toLowerCase()}:${code}`)
    .digest("hex");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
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

async function verifyRequestCredentials(user, req) {
  const passwordCurrent = String(req.body?.passwordCurrent || "");
  if (!(await user.correctPassword(passwordCurrent))) {
    logSecurityEvent(
      EVENT.EMAIL_CHANGE_FAILED,
      {
        userId: user.id,
        ip: req.ip,
        userAgent: req.headers["user-agent"],
        details: { stage: "request", reason: "invalid_password" },
        req,
      },
      "warn",
    );
    return new AppError("Ընթացիկ գաղտնաբառը սխալ է։", 401, "INVALID_PASSWORD");
  }

  if (user.mfaEnabledAt) {
    const totpCode = String(req.body?.totpCode || req.body?.code || "");
    const mfaCheck = await verifyAndConsumeTotp(user, totpCode);
    if (!mfaCheck.valid) {
      logSecurityEvent(
        EVENT.EMAIL_CHANGE_FAILED,
        {
          userId: user.id,
          ip: req.ip,
          userAgent: req.headers["user-agent"],
          details: { stage: "request", reason: `mfa_${mfaCheck.reason}` },
          req,
        },
        "warn",
      );
      return new AppError(
        mfaCheck.reason === "replayed"
          ? "Այս կոդն արդեն օգտագործվել է։ Սպասեք հաջորդ կոդին։"
          : "Google Authenticator-ի կոդը սխալ է կամ ժամկետանց։",
        400,
        "MFA_INVALID_CODE",
      );
    }
    user.mfaVerifiedAt = new Date();
    await user.save({ fields: ["mfaVerifiedAt"] });
  }
  return null;
}

async function checkResendCooldown(userId) {
  const latest = await EmailChangeRequest.findOne({
    where: { userId, consumedAt: null },
    order: [["createdAt", "DESC"]],
  });
  if (!latest) return { blocked: false };

  const elapsedMs = Date.now() - new Date(latest.lastSentAt).getTime();
  if (elapsedMs < RESEND_COOLDOWN_MS) {
    return {
      blocked: true,
      waitSeconds: Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000),
    };
  }
  return { blocked: false };
}

async function createAndSendChangeCode(user, ip) {
  const code = String(crypto.randomInt(100000, 1000000));
  const oldEmail = user.email.trim().toLowerCase();
  const now = new Date();

  await EmailChangeRequest.destroy({
    where: { userId: user.id, consumedAt: null },
  });

  const record = await EmailChangeRequest.create({
    userId: user.id,
    oldEmail,
    codeHash: hashEmailCode(user.id, oldEmail, code),
    codeExpiresAt: new Date(now.getTime() + CODE_TTL_MS),
    attempts: 0,
    lastSentAt: now,
    ipAddress: ip || null,
  });

  try {
    return await new Email(user).sendEmailChangeCode(code, 10);
  } catch (err) {
    await record.destroy().catch(() => {});
    throw err;
  }
}

function findActiveCodeRequest(userId, oldEmail) {
  return EmailChangeRequest.findOne({
    where: {
      userId,
      oldEmail,
      consumedAt: null,
      codeHash: { [Op.ne]: null },
    },
    order: [["createdAt", "DESC"]],
  });
}

async function recordInvalidCodeAttempt(record, user, req) {
  record.attempts += 1;
  const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - record.attempts);
  if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
    await record.destroy().catch(() => {});
  } else {
    await record.save({ fields: ["attempts"] });
  }

  logSecurityEvent(
    EVENT.EMAIL_CHANGE_FAILED,
    {
      userId: user.id,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
      details: { stage: "verify", reason: "invalid_code", remaining },
      req,
    },
    "warn",
  );

  if (remaining === 0) {
    return new AppError(
      "Սխալ փորձերի սահմանաչափը սպառվել է։ Խնդրում ենք նոր կոդ պահանջել։",
      429,
      "EMAIL_CHANGE_CODE_LOCKED",
    );
  }
  return new AppError(
    `Հաստատման կոդը սխալ է։ Մնացել է ${remaining} փորձ։`,
    400,
    "EMAIL_CHANGE_INVALID_CODE",
  );
}

async function issueVerificationToken(record) {
  const verificationToken = crypto.randomBytes(32).toString("hex");
  record.codeHash = null;
  record.codeExpiresAt = null;
  record.verifiedTokenHash = hashToken(verificationToken);
  record.verifiedExpiresAt = new Date(Date.now() + VERIFIED_TTL_MS);
  await record.save({
    fields: [
      "codeHash",
      "codeExpiresAt",
      "verifiedTokenHash",
      "verifiedExpiresAt",
    ],
  });
  return verificationToken;
}

function findVerifiedChangeRequest(userId, oldEmail) {
  return EmailChangeRequest.findOne({
    where: {
      userId,
      oldEmail,
      consumedAt: null,
      verifiedTokenHash: { [Op.ne]: null },
    },
    order: [["createdAt", "DESC"]],
  });
}

async function applyEmailChange(user, record, newEmail, req, res) {
  const previousEmail = user.email;
  user.email = newEmail;
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  await user.save({ fields: ["email", "sessionVersion"] });

  record.consumedAt = new Date();
  record.verifiedTokenHash = null;
  await record.save({ fields: ["consumedAt", "verifiedTokenHash"] });

  await revokeAllUserSessions(user.id, "admin_action");
  await invalidatePendingResetsForUser(user.id).catch(() => {});
  await createSessionAndSetCookies(user, req, res);

  // Best-effort security alert to the old email address.
  new Email({ name: user.name, email: previousEmail })
    .sendEmailChangedNotice(newEmail)
    .catch(() => {});

  const fullUser = (await findUserWithFilesById(user.id)) || user;
  return { previousEmail, fullUser };
}

module.exports = {
  CODE_TTL_MS,
  VERIFIED_TTL_MS,
  RESEND_COOLDOWN_MS,
  MAX_VERIFY_ATTEMPTS,
  EMAIL_REGEX,
  hashEmailCode,
  hashToken,
  timingSafeHexEqual,
  maskEmail,
  verifyRequestCredentials,
  checkResendCooldown,
  createAndSendChangeCode,
  findActiveCodeRequest,
  recordInvalidCodeAttempt,
  issueVerificationToken,
  findVerifiedChangeRequest,
  applyEmailChange,
};
