"use strict";

const crypto = require("crypto");
const AppError = require("../../utils/appError");
const Email = require("../../utils/Email");
const { passwordPolicyProblems } = require("../../utils/password");
const sessionLib = require("../../lib/session");
const { logSecurityEvent, EVENT } = require("../../utils/securityLogger");
const DB = require("../../models");
const {
  RESET_TTL_MS,
  RESEND_COOLDOWN_MS,
  MAX_EMAILS_PER_HOUR,
  EMAIL_RATE_WINDOW_MS,
  MAX_CODE_ATTEMPTS,
  TOKEN_HEX_RE,
  EMAIL_REGEX,
  hashResetToken,
  hashResetCode,
  timingSafeHexEqual,
  maskEmail,
  buildResetUrl,
  padResponseTime,
  toTokenStateError,
} = require("./passwordResetHelpers");

const { User, PasswordResetRequest, LoginAttempt } = DB.models;
const { Op } = DB.Sequelize;

async function invalidatePendingResetsForUser(userId) {
  if (!userId || !PasswordResetRequest) return 0;
  const [count] = await PasswordResetRequest.update(
    { consumedAt: new Date(), tokenHash: null, codeHash: null },
    { where: { userId, consumedAt: null } },
  );
  return count;
}

async function findActiveAdminByEmail(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) return null;
  const user = await User.findOne({ where: { email: cleanEmail, role: "admin" } });
  return !user || user.disabledAt || user.deleted ? null : user;
}

async function checkSendEligibility(userId, { allowSupersedeActive = true } = {}) {
  // Query without consumedAt filter so superseded/consumed sends still enforce cooldown & hourly cap.
  const latest = await PasswordResetRequest.findOne({
    where: { userId },
    order: [["createdAt", "DESC"]],
  });
  if (latest && !allowSupersedeActive && !latest.consumedAt && new Date(latest.expiresAt).getTime() > Date.now()) {
    return { allowed: false, reason: "active_exists" };
  }
  if (latest) {
    const elapsedMs = Date.now() - new Date(latest.lastSentAt).getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) {
      return { allowed: false, reason: "cooldown", waitSeconds: Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000) };
    }
  }
  const sentLastHour = await PasswordResetRequest.count({
    where: { userId, lastSentAt: { [Op.gte]: new Date(Date.now() - EMAIL_RATE_WINDOW_MS) } },
  });
  return sentLastHour >= MAX_EMAILS_PER_HOUR ? { allowed: false, reason: "hourly_cap" } : { allowed: true };
}

async function checkResendCooldown(userId) {
  const result = await checkSendEligibility(userId, { allowSupersedeActive: true });
  return { blocked: !result.allowed, reason: result.reason, waitSeconds: result.waitSeconds };
}

async function createAndSendReset(user, { ip, triggerReason = "forgot_password", backgroundDelivery = false } = {}) {
  const cleanEmail = user.email.trim().toLowerCase();
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashResetToken(rawToken);
  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashResetCode(user.id, cleanEmail, tokenHash, code);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESET_TTL_MS);

  // Supersede prior unconsumed tokens/codes while retaining lastSentAt history for anti-spam caps.
  await invalidatePendingResetsForUser(user.id);

  const record = await PasswordResetRequest.create({
    userId: user.id,
    email: cleanEmail,
    tokenHash,
    codeHash,
    expiresAt,
    attempts: 0,
    lastSentAt: now,
    triggerReason,
    ipAddress: ip || null,
  });

  const deliver = () =>
    new Email(user, buildResetUrl(rawToken)).sendPasswordReset(
      code,
      Math.round(RESET_TTL_MS / 60000),
      triggerReason,
    );

  if (backgroundDelivery) {
    const deliveryPromise = deliver().catch(async (err) => {
      await record.destroy().catch(() => {});
      console.error("[AUTH] Password reset email delivery failed:", err.message);
      return null;
    });
    return { delivery: { deliveredVia: "queued" }, deliveryPromise, expiresAt, maskedEmail: maskEmail(cleanEmail) };
  }

  try {
    return { delivery: await deliver(), expiresAt, maskedEmail: maskEmail(cleanEmail) };
  } catch (err) {
    await record.destroy().catch(() => {});
    throw err;
  }
}

async function triggerAfterFailedLogin(user, req) {
  if (!user || user.role !== "admin" || user.disabledAt || user.deleted) {
    return { sent: false, reason: "ineligible" };
  }
  try {
    const eligibility = await checkSendEligibility(user.id, { allowSupersedeActive: false });
    if (!eligibility.allowed) {
      return { sent: false, reason: eligibility.reason, waitSeconds: eligibility.waitSeconds };
    }
    const result = await createAndSendReset(user, { ip: req.ip, triggerReason: "failed_login", backgroundDelivery: true });
    logSecurityEvent(EVENT.PASSWORD_RESET_REQUESTED, {
      userId: user.id,
      ip: req.ip,
      userAgent: req.headers?.["user-agent"],
      details: { triggerReason: "failed_login", deliveryChannel: result.delivery?.deliveredVia || "queued" },
      req,
    });
    return { sent: true, ...result };
  } catch (err) {
    console.error("[AUTH] Failed to send automatic password reset email:", err.message);
    return { sent: false, reason: "send_failed" };
  }
}

async function findResetStateByToken(rawToken) {
  const cleanToken = String(rawToken || "").trim();
  if (!TOKEN_HEX_RE.test(cleanToken)) return { status: "invalid" };
  const record = await PasswordResetRequest.findOne({ where: { tokenHash: hashResetToken(cleanToken) } });
  if (!record) return { status: "invalid" };
  if (record.consumedAt) return { status: "consumed" };
  const expiresMs = new Date(record.expiresAt).getTime();
  if (Date.now() > expiresMs) return { status: "expired" };
  if (record.attempts >= MAX_CODE_ATTEMPTS && !record.verifiedAt) return { status: "locked" };

  const user = await User.findByPk(record.userId);
  if (!user || user.role !== "admin" || user.disabledAt || user.deleted) return { status: "invalid" };
  // Reject tokens issued before an admin email change.
  if (String(user.email || "").trim().toLowerCase() !== String(record.email || "").trim().toLowerCase()) {
    return { status: "invalid" };
  }
  return { status: "valid", record, user, remainingSeconds: Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000)) };
}

async function verifyResetCode(record, user, rawCode, req) {
  if (record.verifiedAt) return { ok: true, alreadyVerified: true };
  const code = String(rawCode || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) {
    return new AppError("Մուտքագրեք 6-նիշանոց վերականգնման կոդը։", 400, "RESET_CODE_INVALID");
  }

  // Atomically reserve an attempt slot before comparing to prevent concurrent brute-force races.
  const [reserved] = await PasswordResetRequest.update(
    { attempts: DB.Sequelize.literal("attempts + 1") },
    {
      where: {
        id: record.id,
        consumedAt: null,
        verifiedAt: null,
        attempts: { [Op.lt]: MAX_CODE_ATTEMPTS },
        expiresAt: { [Op.gt]: new Date() },
      },
    },
  );
  if (reserved !== 1) return toTokenStateError("locked");

  const fresh = await PasswordResetRequest.findByPk(record.id, { attributes: ["attempts"] });
  const attemptsNow = fresh?.attempts ?? record.attempts + 1;
  const remaining = Math.max(0, MAX_CODE_ATTEMPTS - attemptsNow);
  const expected = hashResetCode(user.id, record.email, record.tokenHash, code);

  if (!timingSafeHexEqual(expected, record.codeHash)) {
    if (remaining === 0) {
      await PasswordResetRequest.update(
        { consumedAt: new Date(), codeHash: null, tokenHash: null },
        { where: { id: record.id, consumedAt: null } },
      );
    }
    logSecurityEvent(EVENT.PASSWORD_RESET_FAILED, {
      userId: user.id,
      ip: req.ip,
      userAgent: req.headers?.["user-agent"],
      details: { stage: "verify", reason: "invalid_code", remaining },
      req,
    }, "warn");
    return remaining === 0
      ? toTokenStateError("locked")
      : new AppError(`Վերականգնման կոդը սխալ է։ Մնացել է ${remaining} փորձ։`, 400, "RESET_CODE_INVALID");
  }

  const [verifiedCount] = await PasswordResetRequest.update(
    { verifiedAt: new Date(), codeHash: null },
    { where: { id: record.id, consumedAt: null, verifiedAt: null, expiresAt: { [Op.gt]: new Date() } } },
  );
  if (verifiedCount !== 1) return toTokenStateError("expired");

  logSecurityEvent(EVENT.PASSWORD_RESET_VERIFIED, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers?.["user-agent"],
    req,
  });
  return { ok: true };
}

async function completePasswordReset(record, user, { password, passwordConfirm }, req) {
  if (!record.verifiedAt) {
    return new AppError("Նախ հաստատեք էլ․ փոստին ուղարկված 6-նիշանոց վերականգնման կոդը։", 400, "RESET_CODE_NOT_VERIFIED");
  }
  const nextPassword = typeof password === "string" ? password : "";
  const confirmPassword = typeof passwordConfirm === "string" ? passwordConfirm : "";
  if (!nextPassword || nextPassword !== confirmPassword) {
    return new AppError("Գաղտնաբառերը չեն համընկնում։", 400, "PASSWORD_MISMATCH");
  }
  const policyProblems = passwordPolicyProblems(nextPassword);
  if (policyProblems.length > 0) return new AppError(policyProblems.join(". "), 400, "WEAK_PASSWORD");
  const [affectedCount] = await PasswordResetRequest.update(
    { consumedAt: new Date(), tokenHash: null, codeHash: null },
    { where: { id: record.id, consumedAt: null, expiresAt: { [Op.gt]: new Date() } } },
  );
  if (affectedCount !== 1) return toTokenStateError("expired");

  // Keep MFA enrollment intact and clear stale step-up timestamp so next login enforces MFA.
  user.password = nextPassword;
  user.mfaVerifiedAt = null;
  await user.save();

  await sessionLib.revokeAllUserSessions(user.id, "password_changed").catch(() => {});
  require("../../lib/sse").closeAdminOrderClientsForUser(user.id);
  if (LoginAttempt) {
    await LoginAttempt.destroy({ where: { identifier: user.email.trim().toLowerCase(), success: false } }).catch(() => {});
  }
  logSecurityEvent(EVENT.PASSWORD_RESET_COMPLETED, { userId: user.id, ip: req.ip, userAgent: req.headers?.["user-agent"], details: { method: "email_reset" }, req });
  logSecurityEvent(EVENT.PASSWORD_CHANGED, { userId: user.id, ip: req.ip, details: { method: "email_reset" }, req });
  new Email(user).sendPasswordChangedNotice().catch(() => {});
  return null;
}

module.exports = {
  RESET_TTL_MS,
  RESEND_COOLDOWN_MS,
  MAX_EMAILS_PER_HOUR,
  EMAIL_RATE_WINDOW_MS,
  MAX_CODE_ATTEMPTS,
  EMAIL_REGEX,
  hashResetToken,
  hashResetCode,
  maskEmail,
  padResponseTime,
  invalidatePendingResetsForUser,
  findActiveAdminByEmail,
  checkSendEligibility,
  checkResendCooldown,
  createAndSendReset,
  triggerAfterFailedLogin,
  findResetStateByToken,
  toTokenStateError,
  verifyResetCode,
  completePasswordReset,
};
