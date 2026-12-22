const crypto = require("crypto");
const catchAsync = require("../utils/catchAsync");
const AppError = require("./../utils/appError");
const Email = require("../utils/Email");
const Validator = require("../utils/validation");
const { safePasswordCompare } = require("../utils/timingSafe");
const {
  hashPassword,
  needsRehash,
  passwordPolicyProblems,
} = require("../utils/password");
const sessionManager = require("../utils/sessionManager");
const { publicUrl } = require("../utils/publicUrl");
const {
  createSessionAndSetCookies,
  clearSessionCookies,
  invalidateSession,
  revokeAllUserSessions,
  getSessionFromCookies,
  verifySessionBinding,
} = require("../lib/session");
const { logSecurityEvent, EVENT } = require("../utils/securityLogger");
const { isAdminMfaMandatory } = require("../middleware/authenticate");
const { parseAllowlist, normalizeIp } = require("../middleware/adminIpAllowlist");
const DB = require("../models");
const { User } = DB.models;
const { Op } = DB.Sequelize;
// Safe user DTO: never expose internal security fields.
function safeUserDTO(user) {
  const dto = user.toJSON ? user.toJSON() : { ...user.get() };
  // Never leak these even if toJSON fails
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
  const user = await User.findOne({
    where: { email },
    include: [
      { model: DB.models.File, as: "files" },
    ],
  });
  // Generic error: same message for a missing user or a wrong password.
  const authErr = new AppError("Սխալ էլ․ հասցե կամ գաղտնաբառ", 401);
  const userPassword = user ? user.password : null;
  const passwordValid = await safePasswordCompare(password, userPassword);
  if (!user || !passwordValid || user.role !== "admin") {
    // Feed the per-(identifier, IP) lockout counter when the guard is mounted.
    req.recordLoginFailure?.();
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
  // AUTH-02: migrate legacy bcrypt hashes to Argon2id in the background.
  if (needsRehash(user.password)) {
    hashPassword(password)
      .then((hash) =>
        User.update({ password: hash }, { where: { id: user.id } }),
      )
      .catch((err) =>
        console.error("[AUTH] background password rehash failed:", err.message),
      );
  }
  // MFA-enabled admins get a challenge token, not a session (AUTH-04).
  if (user.role === "admin" && user.mfaEnabledAt) {
    const mfaToken = sessionManager.createMfaChallengeToken(user);
    logSecurityEvent(EVENT.MFA_CHALLENGE_ISSUED, {
      userId: user.id,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
      details: { reason: "password_accepted" },
      req,
    });
    // Password was correct, so reset the brute-force counter; MFA has its own.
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
  // Record success too: the row is part of the brute-force audit trail.
  req.recordLoginSuccess?.();
  sendAuthResponse(res, req, {
    user,
  });
});
// Sessions are server-side double-cookie sessions now; there is no refresh
// token. This endpoint only reports whether the session is still alive.
exports.refreshToken = catchAsync(async (req, res, next) => {
  const session = await getSessionFromCookies(req);
  const binding = verifySessionBinding(req, session);
  if (!binding.ok) {
    if (
      session?._tokenHash &&
      (binding.reason === "user_agent_mismatch" ||
        binding.reason === "sig_mismatch" ||
        binding.reason === "fingerprint_mismatch")
    ) {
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
    clearSessionCookies(res, req);
    return next(new AppError("Session expired", 401));
  }
  const user = await User.findByPk(session.user_id, {
    include: [
      { model: DB.models.File, as: "files" },
    ],
  });
  if (!user || user.disabledAt || user.deleted) {
    clearSessionCookies(res, req);
    return next(new AppError("User not found or disabled", 401));
  }
  res.status(200).json({ status: "success", user: safeUserDTO(user) });
});
exports.logOut = catchAsync(async (req, res, next) => {
  // SPA double-cookie session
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
  if (!req.user) {
    return next(new AppError("Not authenticated", 401));
  }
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
// Returns current authenticated user; verifies token is still valid
exports.safeUserDTO = safeUserDTO;
exports.getMe = catchAsync(async (req, res, next) => {
  // Re-verify server-authoritative state
  const user = await User.findByPk(req.user.id, {
    include: [
      { model: DB.models.File, as: "files" },
    ],
  });
  if (!user || user.disabledAt) {
    clearSessionCookies(res, req);
    return res
      .status(401)
      .json({ status: "fail", message: "User not found or disabled" });
  }
  res.status(200).json({
    status: "success",
    user: safeUserDTO(user),
  });
});
// Verifies the session, then loads req.user from DB
exports.protect = catchAsync(async (req, res, next) => {
  if (req.cookies?.session_token) {
    const { authenticate } = require("../middleware/authenticate");
    return authenticate(req, res, next);
  }
  if (req.originalUrl?.startsWith("/api")) {
    return next(new AppError("Խնդրում ենք մուտք գործել", 401));
  }
  return res.redirect("/");
});
// Checks admin role plus IP allowlist and mandatory MFA enrollment for soft-auth routes.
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
exports.canUseAdminPrivilege = canUseAdminPrivilege;

// Soft auth: populates req.user when the session is valid, never blocks.
exports.isLoggedIn = async (req, res, next) => {
  res.locals.user = undefined;
  if (req.cookies?.session_token && req.cookies?.session_sig) {
    try {
      const session = await getSessionFromCookies(req);
      const binding = verifySessionBinding(req, session);
      if (binding.ok) {
        const user = await User.findByPk(session.user_id);
        if (user && !user.disabledAt && !user.deleted) {
          req.user = user;
          res.locals.user = safeUserDTO(user);
        }
      }
    } catch {
    }
  }
  next();
};
// Restrict access to specific roles (role loaded from DB, never JWT payload)
exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError("Not authenticated", 401));
    }
    if (!roles.includes(req.user.role)) {
      logSecurityEvent(
        EVENT.ADMIN_ACCESS_DENIED,
        {
          userId: req.user.id,
          ip: req.ip,
          userAgent: req.headers["user-agent"],
          details: { requiredRoles: roles, userRole: req.user.role },
          req,
        },
        "warn",
      );
      return next(
        new AppError(
          "Դուք իրավասություն չունեք կատարելու այս գործողությունը",
          403,
        ),
      );
    }
    next();
  };
};

// Redirect already-logged-in users away from auth pages
exports.protectUser = (req, res, next) => {
  if (res.locals.user) {
    return res.redirect("/");
  }
  next();
};
exports.disableUser = catchAsync(async (req, res, next) => {
  const user = await User.findByPk(req.params.id);
  if (!user) {
    return next(new AppError("User not found", 404));
  }
  if (user.role === "admin") {
    return next(new AppError("Cannot disable admin users", 403));
  }
  user.disabledAt = new Date();
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  user.login_token = null;
  await user.save({ validateBeforeSave: false });
  await revokeAllUserSessions(user.id, "admin_action");
  logSecurityEvent(EVENT.USER_DISABLED, {
    userId: req.user.id,
    ip: req.ip,
    details: { targetUser: user.id, targetEmail: user.email },
    req,
  });
  res.status(200).json({
    status: "success",
    message: "User has been disabled",
  });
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
  if (!user) {
    return next(new AppError("User not found", 404));
  }
  const passwordCorrect = await user.correctPassword(req.body.passwordCurrent);
  if (!passwordCorrect) {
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
    return next(err);
  }
  if (user.mfaEnabledAt) {
    const totpCode = String(req.body?.totpCode || req.body?.code || "");
    const mfaCheck = await require("./mfa").verifyAndConsumeTotp(
      user,
      totpCode,
    );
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
      return next(
        new AppError(
          mfaCheck.reason === "replayed"
            ? "Այս կոդն արդեն օգտագործվել է։ Սպասեք հաջորդ կոդին։"
            : "Անհրաժեշտ է վավեր 6-նիշանոց Google Authenticator կոդ։",
          400,
          "MFA_INVALID_CODE",
        ),
      );
    }
    user.mfaVerifiedAt = new Date();
  }
  const updatePolicyProblems = passwordPolicyProblems(req.body.password);
  if (updatePolicyProblems.length > 0) {
    return next(
      new AppError(updatePolicyProblems.join(". "), 400, "WEAK_PASSWORD"),
    );
  }
  user.password = req.body.password;
  await user.save();
  await revokeAllUserSessions(user.id, "password_changed");
  logSecurityEvent(EVENT.PASSWORD_CHANGED, {
    userId: user.id,
    ip: req.ip,
    details: { method: "user_update" },
    req,
  });
  await createSessionAndSetCookies(user, req, res);
  const fullUser =
    (await User.findByPk(user.id, {
      include: [{ model: DB.models.File, as: "files" }],
    })) || user;
  sendAuthResponse(res, req, {
    user: fullUser,
  });
});