"use strict";
// TOTP multi-factor authentication (AUTH-04).
const crypto = require("crypto");
const QRCode = require("qrcode");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const sessionManager = require("../utils/sessionManager");
const totp = require("../utils/totp");
const redis = require("../utils/redisClient");
const DB = require("../models");
const {
  createSessionAndSetCookies,
  revokeAllUserSessions,
} = require("../lib/session");
const { logSecurityEvent, EVENT } = require("../utils/securityLogger");
const { runInTransaction } = require("../utils/transaction");

const ISSUER = "Plus-Minus Shop";
const RECOVERY_CODE_COUNT = 10;
const CHALLENGE_MAX_FAILS = 5;

// Unparseable recovery-code hashes mean "none", never a mid-challenge throw.
function parseRecoveryHashes(user) {
  if (!user.mfaRecoveryCodeHashes) return [];
  try {
    const parsed = JSON.parse(user.mfaRecoveryCodeHashes);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

async function verifyAndConsumeTotp(user, token) {
  if (!user?.mfaSecret) {
    return { valid: false, reason: "missing_secret" };
  }
  const { valid, delta } = totp.verifyTotp(user.mfaSecret, String(token || ""));
  if (!valid) {
    return { valid: false, reason: "invalid" };
  }
  const counter =
    Math.floor(Date.now() / 1000 / totp.DEFAULT_STEP_SECONDS) + delta;
  const replayKey = `mfa_used:${user.id}:${counter}`;
  try {
    const acquired = await redis.set(replayKey, "1", { EX: 90, NX: true });
    if (!acquired) {
      return { valid: false, reason: "replayed" };
    }
  } catch (err) {
    if (process.env.NODE_ENV === "production") {
      console.error("[MFA] Replay store unavailable (failing closed):", err?.message || err);
      return { valid: false, reason: "replay_store_unavailable" };
    }
  }
  return { valid: true };
}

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

// POST /mfa/enroll: mint a pending secret; nothing locks out before verify.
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

// POST /mfa/verify: recovery codes are returned exactly once, hashed on disk.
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
    return next(
      new AppError(
        check.reason === "replayed"
          ? "Այս կոդն արդեն օգտագործվել է։ Սպասեք հաջորդ կոդին։"
          : "Հաստատման կոդը սխալ է կամ ժամկետանց։",
        400,
        "MFA_INVALID_CODE",
      ),
    );
  }

  const codes = totp.generateRecoveryCodes(RECOVERY_CODE_COUNT);
  const now = new Date();
  user.mfaEnabledAt = now;
  // Enrollment counts as a fresh confirmation, so setup does not hit step-up.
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
    // Shown once; the client must present these to the user immediately.
    recoveryCodes: codes.map((c) => c.code),
    recoveryCodesRemaining: codes.length,
  });
});

// POST /mfa/disable: needs both the account password and a current TOTP code.
exports.disable = catchAsync(async (req, res, next) => {
  const user = req.user;
  const password = String(req.body?.password || "");
  const token = String(req.body?.token || req.body?.code || "");

  if (!user.mfaEnabledAt || !user.mfaSecret) {
    return next(
      new AppError(
        "Երկփուլային անվտանգությունը միացված չէ։",
        400,
        "MFA_NOT_ENROLLED",
      ),
    );
  }

  const passwordValid = await user.correctPassword(password);
  if (!passwordValid) {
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
    return next(
      new AppError(
        "Գաղտնաբառը սխալ է։",
        401,
        "MFA_INVALID_PASSWORD",
      ),
    );
  }

  const check = await verifyAndConsumeTotp(user, token);
  if (!check.valid) {
    return next(
      new AppError(
        check.reason === "replayed"
          ? "Այս կոդն արդեն օգտագործվել է։ Սպասեք հաջորդ կոդին։"
          : "Հաստատման կոդը սխալ է կամ ժամկետանց։",
        400,
        "MFA_INVALID_CODE",
      ),
    );
  }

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

  logSecurityEvent(EVENT.MFA_DISABLED, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    req,
  });

  res.status(200).json({ status: "success", enabled: false });
});

// POST /mfa/recovery-codes: requires password + live TOTP to rotate backup codes.
exports.regenerateRecoveryCodes = catchAsync(async (req, res, next) => {
  const user = req.user;
  const password = String(req.body?.password || "");
  const token = String(req.body?.token || req.body?.code || "");

  if (!user.mfaEnabledAt || !user.mfaSecret) {
    return next(
      new AppError(
        "Երկփուլային անվտանգությունը միացված չէ։",
        400,
        "MFA_NOT_ENROLLED",
      ),
    );
  }

  const passwordValid = await user.correctPassword(password);
  if (!passwordValid) {
    return next(
      new AppError("Գաղտնաբառը սխալ է։", 401, "MFA_INVALID_PASSWORD"),
    );
  }

  const check = await verifyAndConsumeTotp(user, token);
  if (!check.valid) {
    return next(
      new AppError(
        check.reason === "replayed"
          ? "Այս կոդն արդեն օգտագործվել է։ Սպասեք հաջորդ կոդին։"
          : "Հաստատման կոդը սխալ է կամ ժամկետանց։",
        400,
        "MFA_INVALID_CODE",
      ),
    );
  }

  const codes = totp.generateRecoveryCodes(RECOVERY_CODE_COUNT);
  user.mfaRecoveryCodeHashes = JSON.stringify(codes.map((c) => c.hash));
  user.mfaVerifiedAt = new Date();
  await user.save({ fields: ["mfaRecoveryCodeHashes", "mfaVerifiedAt"] });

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

// POST /auth/mfa/challenge: the only place an MFA admin gets a session.
exports.challenge = catchAsync(async (req, res, next) => {
  const mfaToken = req.body?.mfaToken;
  const token = String(req.body?.token || req.body?.code || "");
  const recoveryCode = req.body?.recoveryCode
    ? String(req.body.recoveryCode)
    : "";

  const failKey =
    "mfa_challenge_fail:" +
    crypto
      .createHash("sha256")
      .update(String(mfaToken || ""))
      .digest("hex");

  const priorFails = Number(await redis.get(failKey).catch(() => 0)) || 0;
  if (priorFails >= CHALLENGE_MAX_FAILS) {
    return next(
      new AppError(
        "Հաստատման փորձերի սահմանաչափը սպառվել է։ Խնդրում ենք նորից մուտք գործել։",
        401,
        "MFA_CHALLENGE_INVALID",
      ),
    );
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
    return next(
      new AppError(
        "Երկփուլային հաստատման ժամկետը լրացել է կամ անվավեր է։ Խնդրում ենք նորից մուտք գործել։",
        401,
        "MFA_CHALLENGE_INVALID",
      ),
    );
  }

  const user = result.user;
  let verified = false;
  let failureReason = recoveryCode ? "invalid_recovery_code" : "invalid_code";

  const consumeChallengeJti = async () => {
    if (!result.jti) return { ok: true };
    const usedKey = `mfa_challenge_used:${result.jti}`;
    try {
      const consumed = await redis.set(usedKey, "1", { EX: 300, NX: true });
      if (!consumed) {
        return {
          ok: false,
          err: new AppError(
            "Երկփուլային հաստատման ժամկետը լրացել է կամ արդեն օգտագործվել է։ Խնդրում ենք նորից մուտք գործել։",
            401,
            "MFA_CHALLENGE_INVALID",
          ),
        };
      }
      return { ok: true };
    } catch (err) {
      if (process.env.NODE_ENV === "production") {
        console.error(
          "[MFA] Challenge jti replay store unavailable (failing closed):",
          err?.message || err,
        );
        return {
          ok: false,
          err: new AppError(
            "Անվտանգության ստուգման ծառայությունը ժամանակավորապես անհասանելի է։ Խնդրում ենք փորձել կրկին։",
            503,
            "MFA_REPLAY_STORE_UNAVAILABLE",
          ),
        };
      }
      return { ok: true };
    }
  };

  if (recoveryCode) {
    let remainingCodes = 0;
    const txResult = await runInTransaction(async (t) => {
      const lockedUser = await DB.models.User.findByPk(user.id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (!lockedUser || lockedUser.disabledAt || lockedUser.deleted || !lockedUser.mfaEnabledAt) {
        await t.rollback();
        return { verified: false, reason: "invalid_recovery_code" };
      }
      const hashes = parseRecoveryHashes(lockedUser);
      const match = totp.verifyRecoveryCode(recoveryCode, hashes);
      if (!match.valid) {
        await t.rollback();
        return { verified: false, reason: "invalid_recovery_code" };
      }
      const jtiCheck = await consumeChallengeJti();
      if (!jtiCheck.ok) {
        await t.rollback();
        return { verified: false, jtiErr: jtiCheck.err };
      }
      hashes.splice(match.index, 1);
      remainingCodes = hashes.length;
      lockedUser.mfaRecoveryCodeHashes = hashes.length ? JSON.stringify(hashes) : null;
      lockedUser.mfaVerifiedAt = new Date();
      await lockedUser.save({
        fields: ["mfaVerifiedAt", "mfaRecoveryCodeHashes"],
        transaction: t,
      });
      await t.commit();
      return { verified: true };
    });

    if (txResult.jtiErr) {
      return next(txResult.jtiErr);
    }
    verified = txResult.verified;
    if (verified) {
      logSecurityEvent(
        EVENT.MFA_RECOVERY_CODE_USED,
        {
          userId: user.id,
          ip: req.ip,
          userAgent: req.headers["user-agent"],
          details: { remaining: remainingCodes },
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
    if (!check.valid) {
      failureReason = check.reason;
    }
  }

  if (!verified) {
    await redis.incr(failKey).catch(() => {});
    await redis.expire(failKey, 300).catch(() => {});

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
    return next(
      new AppError(
        failureReason === "replayed"
          ? "Այս կոդն արդեն օգտագործվել է։ Սպասեք հաջորդ կոդին։"
          : "Հաստատման կոդը սխալ է կամ ժամկետանց։",
        401,
        "MFA_INVALID_CODE",
      ),
    );
  }

  if (!recoveryCode) {
    const jtiCheck = await consumeChallengeJti();
    if (!jtiCheck.ok) {
      return next(jtiCheck.err);
    }
    user.mfaVerifiedAt = new Date();
    await user.save({ fields: ["mfaVerifiedAt"] });
  }

  await redis.del(failKey).catch(() => {});

  await createSessionAndSetCookies(user, req, res);

  const fullUser =
    (await DB.models.User.findByPk(user.id, {
      include: [{ model: DB.models.File, as: "files" }],
    })) || user;

  logSecurityEvent(EVENT.MFA_CHALLENGE_SUCCESS, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    details: { method: recoveryCode ? "recovery_code" : "totp" },
    req,
  });

  const { safeUserDTO } = require("./auth");

  res.status(200).json({
    status: "success",
    user: safeUserDTO(fullUser),
    reload: true,
  });
});
