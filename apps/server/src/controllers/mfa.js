"use strict";

const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const { logSecurityEvent, EVENT } = require("../utils/securityLogger");
const { safeUserDTO } = require("../services/auth/authHelpers.service");
const {
  parseRecoveryHashes,
  mfaCodeError,
  verifyAndConsumeTotp,
} = require("../services/mfa/mfaVerification.service");
const {
  enrollPendingMfa,
  activateMfaEnrollment,
  verifyActiveMfaCredentials,
  disableMfaForUser,
  rotateRecoveryCodes,
  completeMfaChallenge,
} = require("../services/mfa/mfaManagement.service");

exports.verifyAndConsumeTotp = verifyAndConsumeTotp;

exports.status = catchAsync(async (req, res) => {
  res.status(200).json({
    status: "success",
    enabled: Boolean(req.user.mfaEnabledAt),
    enrolledAt: req.user.mfaEnabledAt || null,
    recoveryCodesRemaining: req.user.mfaEnabledAt
      ? parseRecoveryHashes(req.user).length
      : 0,
  });
});

// Mint a pending secret without locking out the account before verify succeeds.
exports.enroll = catchAsync(async (req, res, next) => {
  const user = req.user;
  if (user.mfaEnabledAt) {
    return next(
      new AppError(
        "Երկփուլային անվտանգությունն արդեն միացված է։ Նախ անջատեք այն՝ նորից կարգավորելու համար։",
        409,
        "MFA_ALREADY_ENABLED",
      ),
    );
  }

  const { secret, otpauthUri, qrCodeDataUrl } = await enrollPendingMfa(user);

  logSecurityEvent(EVENT.MFA_ENROLLED, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    details: { stage: "pending" },
    req,
  });

  res.status(200).json({
    status: "success",
    secret,
    otpauthUri,
    qrCodeDataUrl,
  });
});

// Recovery codes are returned once here and stored only as hashes.
exports.verify = catchAsync(async (req, res, next) => {
  const user = req.user;
  const token = String(req.body?.token || req.body?.code || "");

  if (user.mfaEnabledAt) {
    return next(
      new AppError(
        "Երկփուլային անվտանգությունն արդեն միացված է։",
        409,
        "MFA_ALREADY_ENABLED",
      ),
    );
  }
  if (!user.mfaSecret) {
    return next(
      new AppError(
        "Ակտիվ 2FA կարգավորում չի գտնվել։ Նախ սկսեք միացման գործընթացը։",
        400,
        "MFA_NOT_ENROLLED",
      ),
    );
  }

  const check = await verifyAndConsumeTotp(user, token);
  if (!check.valid) {
    logSecurityEvent(
      EVENT.MFA_ENROLLMENT_FAILED,
      {
        userId: user.id,
        ip: req.ip,
        userAgent: req.headers["user-agent"],
        details: { reason: check.reason },
        req,
      },
      "warn",
    );
    return next(mfaCodeError(check.reason, 400));
  }

  const { now, codes } = await activateMfaEnrollment(user, req, res);

  logSecurityEvent(EVENT.MFA_ENROLLED, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    details: { stage: "active", recoveryCodes: codes.length },
    req,
  });

  res.status(200).json({
    status: "success",
    enabled: true,
    enrolledAt: now,
    recoveryCodes: codes.map((c) => c.code),
    recoveryCodesRemaining: codes.length,
  });
});

exports.disable = catchAsync(async (req, res, next) => {
  const user = req.user;
  const password = String(req.body?.password || "");
  const token = String(req.body?.token || req.body?.code || "");

  const credErr = await verifyActiveMfaCredentials(user, password, token, {
    logInvalidPassword: true,
    req,
  });
  if (credErr) return next(credErr);

  await disableMfaForUser(user, req, res);

  logSecurityEvent(EVENT.MFA_DISABLED, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    req,
  });

  res.status(200).json({ status: "success", enabled: false });
});

exports.regenerateRecoveryCodes = catchAsync(async (req, res, next) => {
  const user = req.user;
  const password = String(req.body?.password || "");
  const token = String(req.body?.token || req.body?.code || "");

  const credErr = await verifyActiveMfaCredentials(user, password, token, {
    req,
  });
  if (credErr) return next(credErr);

  const codes = await rotateRecoveryCodes(user);

  logSecurityEvent(EVENT.MFA_RECOVERY_CODES_REGENERATED, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    details: { count: codes.length },
    req,
  });

  res.status(200).json({
    status: "success",
    recoveryCodes: codes.map((c) => c.code),
    recoveryCodesRemaining: codes.length,
  });
});

// Complete login for MFA-enabled admins and issue the session cookies.
exports.challenge = catchAsync(async (req, res, next) => {
  const mfaToken = req.body?.mfaToken;
  const token = String(req.body?.token || req.body?.code || "");
  const recoveryCode = req.body?.recoveryCode
    ? String(req.body.recoveryCode)
    : "";

  const outcome = await completeMfaChallenge(req, res, {
    mfaToken,
    token,
    recoveryCode,
  });
  if (outcome.err) return next(outcome.err);

  res.status(200).json({
    status: "success",
    user: safeUserDTO(outcome.fullUser),
    reload: true,
  });
});
