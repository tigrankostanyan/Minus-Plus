"use strict";

const QRCode = require("qrcode");
const AppError = require("../../utils/appError");
const totp = require("../../utils/totp");
const sessionManager = require("../../utils/sessionManager");
const {
  createSessionAndSetCookies,
  revokeAllUserSessions,
} = require("../../lib/session");
const { logSecurityEvent, EVENT } = require("../../utils/securityLogger");
const { findUserWithFilesById } = require("../auth/authHelpers.service");
const {
  ISSUER,
  RECOVERY_CODE_COUNT,
  CHALLENGE_MAX_FAILS,
  mfaCodeError,
  verifyAndConsumeTotp,
  buildChallengeFailKey,
  getChallengeFailCount,
  recordChallengeFailure,
  clearChallengeFailures,
  consumeChallengeJti,
  verifyAndConsumeRecoveryCode,
} = require("./mfaVerification.service");

async function enrollPendingMfa(user) {
  const secret = totp.generateSecret();
  user.mfaSecret = secret;
  user.mfaEnabledAt = null;
  await user.save({ fields: ["mfaSecret", "mfaEnabledAt"] });

  const otpauthUri = totp.buildOtpAuthUri({
    secret,
    accountName: user.email,
    issuer: ISSUER,
  });
  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: "M",
  });

  return { secret, otpauthUri, qrCodeDataUrl };
}

async function activateMfaEnrollment(user, req, res) {
  const codes = totp.generateRecoveryCodes(RECOVERY_CODE_COUNT);
  const now = new Date();
  user.mfaEnabledAt = now;
  // Enrollment counts as a fresh verification so setup does not trigger step-up.
  user.mfaVerifiedAt = now;
  user.mfaRecoveryCodeHashes = JSON.stringify(codes.map((c) => c.hash));
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  await user.save({
    fields: [
      "mfaEnabledAt",
      "mfaVerifiedAt",
      "mfaRecoveryCodeHashes",
      "sessionVersion",
    ],
  });

  await revokeAllUserSessions(user.id, "admin_action");
  await createSessionAndSetCookies(user, req, res);

  return { now, codes };
}

async function verifyActiveMfaCredentials(
  user,
  password,
  token,
  { logInvalidPassword = false, req } = {},
) {
  if (!user.mfaEnabledAt || !user.mfaSecret) {
    return new AppError(
      "Երկփուլային անվտանգությունը միացված չէ։",
      400,
      "MFA_NOT_ENROLLED",
    );
  }

  if (!(await user.correctPassword(password))) {
    if (logInvalidPassword) {
      logSecurityEvent(
        EVENT.MFA_ENROLLMENT_FAILED,
        {
          userId: user.id,
          ip: req.ip,
          details: { action: "disable", reason: "invalid_password" },
          req,
        },
        "warn",
      );
    }
    return new AppError("Գաղտնաբառը սխալ է։", 401, "MFA_INVALID_PASSWORD");
  }

  const check = await verifyAndConsumeTotp(user, token);
  if (!check.valid) {
    return mfaCodeError(check.reason, 400);
  }
  return null;
}

async function disableMfaForUser(user, req, res) {
  user.mfaSecret = null;
  user.mfaEnabledAt = null;
  user.mfaRecoveryCodeHashes = null;
  user.mfaVerifiedAt = null;
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  await user.save({
    fields: [
      "mfaSecret",
      "mfaEnabledAt",
      "mfaRecoveryCodeHashes",
      "mfaVerifiedAt",
      "sessionVersion",
    ],
  });

  await revokeAllUserSessions(user.id, "admin_action");
  await createSessionAndSetCookies(user, req, res);
}

async function rotateRecoveryCodes(user) {
  const codes = totp.generateRecoveryCodes(RECOVERY_CODE_COUNT);
  user.mfaRecoveryCodeHashes = JSON.stringify(codes.map((c) => c.hash));
  user.mfaVerifiedAt = new Date();
  await user.save({ fields: ["mfaRecoveryCodeHashes", "mfaVerifiedAt"] });
  return codes;
}

async function completeMfaChallenge(req, res, { mfaToken, token, recoveryCode }) {
  const failKey = buildChallengeFailKey(mfaToken);
  if ((await getChallengeFailCount(failKey)) >= CHALLENGE_MAX_FAILS) {
    return {
      err: new AppError(
        "Հաստատման փորձերի սահմանաչափը սպառվել է։ Խնդրում ենք նորից մուտք գործել։",
        401,
        "MFA_CHALLENGE_INVALID",
      ),
    };
  }

  const result = await sessionManager.verifyMfaChallengeToken(mfaToken);
  if (!result.valid) {
    logSecurityEvent(
      EVENT.MFA_CHALLENGE_FAILURE,
      {
        ip: req.ip,
        userAgent: req.headers["user-agent"],
        details: { reason: result.reason },
        req,
      },
      "warn",
    );
    return {
      err: new AppError(
        "Երկփուլային հաստատման ժամկետը լրացել է կամ անվավեր է։ Խնդրում ենք նորից մուտք գործել։",
        401,
        "MFA_CHALLENGE_INVALID",
      ),
    };
  }

  const user = result.user;
  let verified = false;
  let failureReason = recoveryCode ? "invalid_recovery_code" : "invalid_code";

  if (recoveryCode) {
    const txResult = await verifyAndConsumeRecoveryCode(
      user.id,
      recoveryCode,
      result.jti,
    );
    if (txResult.jtiErr) return { err: txResult.jtiErr };
    verified = txResult.verified;
    if (verified) {
      logSecurityEvent(
        EVENT.MFA_RECOVERY_CODE_USED,
        {
          userId: user.id,
          ip: req.ip,
          userAgent: req.headers["user-agent"],
          details: { remaining: txResult.remainingCodes },
          req,
        },
        "warn",
      );
    } else {
      failureReason = txResult.reason || "invalid_recovery_code";
    }
  } else {
    const check = await verifyAndConsumeTotp(user, token);
    verified = check.valid;
    if (!check.valid) failureReason = check.reason;
  }

  if (!verified) {
    await recordChallengeFailure(failKey);
    logSecurityEvent(
      EVENT.MFA_CHALLENGE_FAILURE,
      {
        userId: user.id,
        ip: req.ip,
        userAgent: req.headers["user-agent"],
        details: { reason: failureReason },
        req,
      },
      "warn",
    );
    return { err: mfaCodeError(failureReason, 401) };
  }

  if (!recoveryCode) {
    const jtiCheck = await consumeChallengeJti(result.jti);
    if (!jtiCheck.ok) return { err: jtiCheck.err };
    user.mfaVerifiedAt = new Date();
    await user.save({ fields: ["mfaVerifiedAt"] });
  }

  await clearChallengeFailures(failKey);
  await createSessionAndSetCookies(user, req, res);

  const fullUser = (await findUserWithFilesById(user.id)) || user;
  logSecurityEvent(EVENT.MFA_CHALLENGE_SUCCESS, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    details: { method: recoveryCode ? "recovery_code" : "totp" },
    req,
  });

  return { fullUser };
}

module.exports = {
  enrollPendingMfa,
  activateMfaEnrollment,
  verifyActiveMfaCredentials,
  disableMfaForUser,
  rotateRecoveryCodes,
  completeMfaChallenge,
};
