"use strict";

const crypto = require("crypto");
const AppError = require("../../utils/appError");
const totp = require("../../utils/totp");
const redis = require("../../utils/redisClient");
const DB = require("../../models");
const { runInTransaction } = require("../../utils/transaction");

const ISSUER = "Plus-Minus Shop";
const RECOVERY_CODE_COUNT = 10;
const CHALLENGE_MAX_FAILS = 5;

// Treat corrupt recovery hashes as empty rather than throwing mid-challenge.
function parseRecoveryHashes(user) {
  if (!user.mfaRecoveryCodeHashes) return [];
  try {
    const parsed = JSON.parse(user.mfaRecoveryCodeHashes);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function mfaCodeError(reason, statusCode = 400) {
  return new AppError(
    reason === "replayed"
      ? "Այս կոդն արդեն օգտագործվել է։ Սպասեք հաջորդ կոդին։"
      : "Հաստատման կոդը սխալ է կամ ժամկետանց։",
    statusCode,
    "MFA_INVALID_CODE",
  );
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
    // Fail closed in production when the replay store is unreachable.
    if (process.env.NODE_ENV === "production") {
      console.error(
        "[MFA] Replay store unavailable (failing closed):",
        err?.message || err,
      );
      return { valid: false, reason: "replay_store_unavailable" };
    }
  }
  return { valid: true };
}

function buildChallengeFailKey(mfaToken) {
  return (
    "mfa_challenge_fail:" +
    crypto
      .createHash("sha256")
      .update(String(mfaToken || ""))
      .digest("hex")
  );
}

async function getChallengeFailCount(failKey) {
  return Number(await redis.get(failKey).catch(() => 0)) || 0;
}

async function recordChallengeFailure(failKey) {
  await redis.incr(failKey).catch(() => {});
  await redis.expire(failKey, 300).catch(() => {});
}

async function clearChallengeFailures(failKey) {
  await redis.del(failKey).catch(() => {});
}

async function consumeChallengeJti(jti) {
  if (!jti) return { ok: true };
  const usedKey = `mfa_challenge_used:${jti}`;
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
    // Fail closed in production when the challenge replay store is unreachable.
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
}

// Lock the user row so concurrent recovery-code submissions cannot double-spend.
async function verifyAndConsumeRecoveryCode(userId, recoveryCode, jti) {
  let remainingCodes = 0;
  const txResult = await runInTransaction(async (t) => {
    const lockedUser = await DB.models.User.findByPk(userId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (
      !lockedUser ||
      lockedUser.disabledAt ||
      lockedUser.deleted ||
      !lockedUser.mfaEnabledAt
    ) {
      await t.rollback();
      return { verified: false, reason: "invalid_recovery_code" };
    }
    const hashes = parseRecoveryHashes(lockedUser);
    const match = totp.verifyRecoveryCode(recoveryCode, hashes);
    if (!match.valid) {
      await t.rollback();
      return { verified: false, reason: "invalid_recovery_code" };
    }
    const jtiCheck = await consumeChallengeJti(jti);
    if (!jtiCheck.ok) {
      await t.rollback();
      return { verified: false, jtiErr: jtiCheck.err };
    }
    hashes.splice(match.index, 1);
    remainingCodes = hashes.length;
    lockedUser.mfaRecoveryCodeHashes = hashes.length
      ? JSON.stringify(hashes)
      : null;
    lockedUser.mfaVerifiedAt = new Date();
    await lockedUser.save({
      fields: ["mfaVerifiedAt", "mfaRecoveryCodeHashes"],
      transaction: t,
    });
    await t.commit();
    return { verified: true };
  });

  return { ...txResult, remainingCodes };
}

module.exports = {
  ISSUER,
  RECOVERY_CODE_COUNT,
  CHALLENGE_MAX_FAILS,
  parseRecoveryHashes,
  mfaCodeError,
  verifyAndConsumeTotp,
  buildChallengeFailKey,
  getChallengeFailCount,
  recordChallengeFailure,
  clearChallengeFailures,
  consumeChallengeJti,
  verifyAndConsumeRecoveryCode,
};
