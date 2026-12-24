"use strict";

const crypto = require("crypto");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const Validator = require("../utils/validation");
const { safePasswordCompare } = require("../utils/timingSafe");
const sessionManager = require("../utils/sessionManager");
const {
  createSessionAndSetCookies,
  clearSessionCookies,
  invalidateSession,
  revokeAllUserSessions,
  getSessionFromCookies,
  verifySessionBinding,
} = require("../lib/session");
const { logSecurityEvent, EVENT } = require("../utils/securityLogger");
const DB = require("../models");
const {
  safeUserDTO,
  sendAuthResponse,
  canUseAdminPrivilege,
  findUserWithFilesById,
  findUserWithFilesByEmail,
  schedulePasswordRehash,
  handleSuspiciousSessionBinding,
  verifyPasswordUpdateRequest,
} = require("../services/auth/authHelpers.service");
const {
  protect,
  isLoggedIn,
  restrictTo,
  protectUser,
} = require("../services/auth/authMiddleware.service");
const {
  triggerAfterFailedLogin,
  padResponseTime,
  invalidatePendingResetsForUser,
} = require("../services/auth/passwordReset.service");

const { User } = DB.models;

exports.safeUserDTO = safeUserDTO;
exports.canUseAdminPrivilege = canUseAdminPrivilege;
exports.protect = protect;
exports.isLoggedIn = isLoggedIn;
exports.restrictTo = restrictTo;
exports.protectUser = protectUser;

exports.signIn = catchAsync(async (req, res, next) => {
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  const password =
    typeof req.body?.password === "string" ? req.body.password : "";
  req.body.email = email;
  req.body.password = password;

  const validator = new Validator(req.body);
  validator.required("email").required("password").validate();

  const user = await findUserWithFilesByEmail(email);
  // Generic error prevents user enumeration between missing user and wrong password.
  const authErr = new AppError("Սխալ էլ․ հասցե կամ գաղտնաբառ", 401);
  const passwordValid = await safePasswordCompare(
    password,
    user ? user.password : null,
  );

  if (!user || !passwordValid || user.role !== "admin") {
    await req.recordLoginFailure?.();
    logSecurityEvent(
      EVENT.LOGIN_FAILURE,
      {
        userId: user?.id,
        ip: req.ip,
        userAgent: req.headers["user-agent"],
        details: {
          emailHash: crypto
            .createHash("sha256")
            .update(email)
            .digest("hex")
            .slice(0, 12),
          reason: !user
            ? "user_not_found"
            : !passwordValid
              ? "wrong_password"
              : "non_admin_role",
        },
        req,
      },
      "warn",
    );
    const nextFailCount = (req._loginFailCount || 0) + 1;
    const maxFails = req._loginMaxFails || 3;
    if (nextFailCount >= maxFails) {
      const lockStart = Date.now();
      if (user && user.role === "admin" && !user.disabledAt) {
        await triggerAfterFailedLogin(user, req);
      }
      await padResponseTime(lockStart);
      return res.status(429).json({
        status: "fail",
        error: "too_many_attempts",
        code: "LOGIN_LOCKED_RESET_SENT",
        resetSent: true,
        expiresInSeconds: 600,
        cooldownSeconds: 60,
        retryAfter: 900,
        message:
          "3 սխալ փորձ։ Ստուգեք Ձեր էլ․ փոստը՝ գաղտնաբառը վերականգնելու համար (10 րոպե)։",
      });
    }
    return next(authErr);
  }

  if (user.disabledAt) {
    logSecurityEvent(
      EVENT.LOGIN_FAILURE,
      {
        userId: user.id,
        ip: req.ip,
        details: { reason: "user_disabled" },
        req,
      },
      "warn",
    );
    return next(authErr);
  }

  schedulePasswordRehash(user, password);

  // MFA-enabled admins receive a challenge token instead of an active session.
  if (user.role === "admin" && user.mfaEnabledAt) {
    const mfaToken = sessionManager.createMfaChallengeToken(user);
    logSecurityEvent(EVENT.MFA_CHALLENGE_ISSUED, {
      userId: user.id,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
      details: { reason: "password_accepted" },
      req,
    });
    // Reset password brute-force counter; MFA challenge enforces its own limit.
    req.recordLoginSuccess?.();
    return res.status(200).json({ status: "mfa_required", mfaToken });
  }

  await createSessionAndSetCookies(user, req, res);
  logSecurityEvent(EVENT.LOGIN_SUCCESS, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    details: { method: "password" },
    req,
  });
  req.recordLoginSuccess?.();
  sendAuthResponse(res, req, { user });
});

// Double-cookie sessions have no refresh token; this only checks liveness.
exports.refreshToken = catchAsync(async (req, res, next) => {
  const session = await getSessionFromCookies(req);
  const binding = verifySessionBinding(req, session);
  if (!binding.ok) {
    await handleSuspiciousSessionBinding(req, session, binding);
    clearSessionCookies(res, req);
    return next(new AppError("Session expired", 401));
  }

  const user = await findUserWithFilesById(session.user_id);
  if (!user || user.disabledAt || user.deleted) {
    clearSessionCookies(res, req);
    return next(new AppError("User not found or disabled", 401));
  }
  res.status(200).json({ status: "success", user: safeUserDTO(user) });
});

exports.logOut = catchAsync(async (req, res) => {
  const sessionToken = req.cookies?.session_token;
  if (sessionToken) {
    await invalidateSession(
      crypto.createHash("sha256").update(sessionToken).digest("hex"),
      "manual_logout",
    );
  }
  if (req.user?.id) {
    require("../lib/sse").closeAdminOrderClientsForUser(req.user.id);
  }
  clearSessionCookies(res, req);
  logSecurityEvent(EVENT.LOGOUT, {
    userId: req.user?.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    req,
  });
  if (req.headers.accept && req.headers.accept.includes("text/html")) {
    return res.redirect("/");
  }
  res.status(200).json({
    status: "success",
    message: "Դուք դուրս եք եկել հաշվից",
    redirect: "/",
  });
});

exports.logoutAll = catchAsync(async (req, res, next) => {
  if (!req.user) return next(new AppError("Not authenticated", 401));
  await revokeAllUserSessions(req.user.id, "manual_logout").catch(() => {});
  clearSessionCookies(res, req);
  logSecurityEvent(EVENT.LOGOUT_ALL, {
    userId: req.user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    req,
  });
  res.status(200).json({
    status: "success",
    message: "Բոլոր սեսիաները դադարեցվել են",
  });
});

exports.getMe = catchAsync(async (req, res) => {
  const user = await findUserWithFilesById(req.user.id);
  if (!user || user.disabledAt) {
    clearSessionCookies(res, req);
    return res
      .status(401)
      .json({ status: "fail", message: "User not found or disabled" });
  }
  res.status(200).json({ status: "success", user: safeUserDTO(user) });
});

exports.disableUser = catchAsync(async (req, res, next) => {
  const user = await User.findByPk(req.params.id);
  if (!user) return next(new AppError("User not found", 404));
  if (user.role === "admin") {
    return next(new AppError("Cannot disable admin users", 403));
  }

  user.disabledAt = new Date();
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  user.login_token = null;
  await user.save({ validateBeforeSave: false });
  await invalidatePendingResetsForUser(user.id).catch(() => {});
  await revokeAllUserSessions(user.id, "admin_action");

  logSecurityEvent(EVENT.USER_DISABLED, {
    userId: req.user.id,
    ip: req.ip,
    details: { targetUser: user.id, targetEmail: user.email },
    req,
  });
  res.status(200).json({ status: "success", message: "User has been disabled" });
});

exports.updatePassword = catchAsync(async (req, res, next) => {
  const user = await User.findByPk(req.user.id, {
    attributes: [
      "id",
      "name",
      "email",
      "password",
      "login_token",
      "role",
      "sessionVersion",
      "mfaSecret",
      "mfaEnabledAt",
    ],
  });
  if (!user) return next(new AppError("User not found", 404));

  const validationErr = await verifyPasswordUpdateRequest(user, req);
  if (validationErr) return next(validationErr);

  user.password = req.body.password;
  await user.save();
  await invalidatePendingResetsForUser(user.id).catch(() => {});
  await revokeAllUserSessions(user.id, "password_changed");

  logSecurityEvent(EVENT.PASSWORD_CHANGED, {
    userId: user.id,
    ip: req.ip,
    details: { method: "user_update" },
    req,
  });

  await createSessionAndSetCookies(user, req, res);
  const fullUser = (await findUserWithFilesById(user.id)) || user;
  sendAuthResponse(res, req, { user: fullUser });
});
