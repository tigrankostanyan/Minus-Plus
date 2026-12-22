"use strict";

const AppError = require("../../utils/appError");
const {
  hashPassword,
  needsRehash,
  passwordPolicyProblems,
} = require("../../utils/password");
const { invalidateSession } = require("../../lib/session");
const { logSecurityEvent, EVENT } = require("../../utils/securityLogger");
const { isAdminMfaMandatory } = require("../../middleware/authenticate");
const {
  parseAllowlist,
  normalizeIp,
} = require("../../middleware/adminIpAllowlist");
const DB = require("../../models");
const { verifyAndConsumeTotp } = require("../mfa/mfaVerification.service");

const { User } = DB.models;

// Strip internal security fields even if model.toJSON is unavailable.
function safeUserDTO(user) {
  const dto = user.toJSON ? user.toJSON() : { ...user.get() };
  delete dto.password;
  delete dto.passwordResetToken;
  delete dto.passwordResetExpires;
  delete dto.login_token;
  delete dto.sessionVersion;
  delete dto.googleId;
  delete dto.disabledAt;
  delete dto.deleted;
  return dto;
}

function sendAuthResponse(
  res,
  req,
  { user, statusCode = 200, redirect = false },
) {
  if (redirect) {
    return res.redirect("/");
  }
  res.status(statusCode).json({
    status: "success",
    time: `${Date.now() - req.time} ms`,
    user: safeUserDTO(user),
    reload: true,
  });
}

// Enforce admin role, IP allowlist, and mandatory MFA on soft-auth routes.
function canUseAdminPrivilege(req) {
  if (!req?.user || req.user.role !== "admin") return false;
  const allowedIps = parseAllowlist(process.env.ADMIN_IP_ALLOWLIST);
  if (allowedIps.length > 0 && !allowedIps.includes(normalizeIp(req.ip))) {
    return false;
  }
  if (isAdminMfaMandatory() && !req.user.mfaEnabledAt) {
    return false;
  }
  return true;
}

function findUserWithFilesById(userId) {
  return User.findByPk(userId, {
    include: [{ model: DB.models.File, as: "files" }],
  });
}

function findUserWithFilesByEmail(email) {
  return User.findOne({
    where: { email },
    include: [{ model: DB.models.File, as: "files" }],
  });
}

// Upgrade legacy bcrypt hashes to Argon2id asynchronously after login.
function schedulePasswordRehash(user, plainPassword) {
  if (!needsRehash(user.password)) return;
  hashPassword(plainPassword)
    .then((hash) =>
      User.update({ password: hash }, { where: { id: user.id } }),
    )
    .catch((err) =>
      console.error("[AUTH] background password rehash failed:", err.message),
    );
}

async function handleSuspiciousSessionBinding(req, session, binding) {
  if (
    !session?._tokenHash ||
    (binding.reason !== "user_agent_mismatch" &&
      binding.reason !== "sig_mismatch" &&
      binding.reason !== "fingerprint_mismatch")
  ) {
    return;
  }

  await invalidateSession(session._tokenHash, "suspicious").catch((err) => {
    console.error("[refreshToken] failed to destroy hijacked session:", err);
  });

  logSecurityEvent(
    binding.reason === "sig_mismatch"
      ? EVENT.SIG_MISMATCH
      : EVENT.FINGERPRINT_MISMATCH,
    {
      ip: req.ip,
      userId: session.user_id,
      userAgent: req.headers["user-agent"],
      details: { reason: binding.reason, source: "refreshToken" },
      req,
    },
    "warn",
  );
}

async function verifyPasswordUpdateRequest(user, req) {
  if (!(await user.correctPassword(req.body.passwordCurrent))) {
    logSecurityEvent(
      EVENT.LOGIN_FAILURE,
      {
        userId: user.id,
        ip: req.ip,
        details: {
          reason: "wrong_current_password",
          action: "update_password",
        },
        req,
      },
      "warn",
    );
    const err = new AppError("Ընթացիկ գաղտնաբառը սխալ է", 401);
    err.code = "INVALID_PASSWORD";
    return err;
  }

  if (user.mfaEnabledAt) {
    const totpCode = String(req.body?.totpCode || req.body?.code || "");
    const mfaCheck = await verifyAndConsumeTotp(user, totpCode);
    if (!mfaCheck.valid) {
      logSecurityEvent(
        EVENT.LOGIN_FAILURE,
        {
          userId: user.id,
          ip: req.ip,
          details: {
            reason: `mfa_${mfaCheck.reason}`,
            action: "update_password",
          },
          req,
        },
        "warn",
      );
      return new AppError(
        mfaCheck.reason === "replayed"
          ? "Այս կոդն արդեն օգտագործվել է։ Սպասեք հաջորդ կոդին։"
          : "Անհրաժեշտ է վավեր 6-նիշանոց Google Authenticator կոդ։",
        400,
        "MFA_INVALID_CODE",
      );
    }
    user.mfaVerifiedAt = new Date();
  }

  const updatePolicyProblems = passwordPolicyProblems(req.body.password);
  if (updatePolicyProblems.length > 0) {
    return new AppError(updatePolicyProblems.join(". "), 400, "WEAK_PASSWORD");
  }
  return null;
}

module.exports = {
  safeUserDTO,
  sendAuthResponse,
  canUseAdminPrivilege,
  findUserWithFilesById,
  findUserWithFilesByEmail,
  schedulePasswordRehash,
  handleSuspiciousSessionBinding,
  verifyPasswordUpdateRequest,
};
