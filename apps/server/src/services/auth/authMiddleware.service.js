"use strict";

const catchAsync = require("../../utils/catchAsync");
const AppError = require("../../utils/appError");
const {
  getSessionFromCookies,
  verifySessionBinding,
} = require("../../lib/session");
const { logSecurityEvent, EVENT } = require("../../utils/securityLogger");
const DB = require("../../models");
const { safeUserDTO } = require("./authHelpers.service");

const { User } = DB.models;

const protect = catchAsync(async (req, res, next) => {
  if (req.cookies?.session_token) {
    const { authenticate } = require("../../middleware/authenticate");
    return authenticate(req, res, next);
  }
  if (req.originalUrl?.startsWith("/api")) {
    return next(new AppError("Խնդրում ենք մուտք գործել", 401));
  }
  return res.redirect("/");
});

// Soft auth: populates req.user when the session is valid, never blocks.
const isLoggedIn = async (req, res, next) => {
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
      // Soft auth ignores invalid or transient session errors.
    }
  }
  next();
};

// Restrict access using the DB-loaded user role, never a client payload.
const restrictTo = (...roles) => {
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

const protectUser = (req, res, next) => {
  if (res.locals.user) {
    return res.redirect("/");
  }
  next();
};

module.exports = {
  protect,
  isLoggedIn,
  restrictTo,
  protectUser,
};
