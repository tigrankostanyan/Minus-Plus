"use strict";

const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const sessionLib = require("../lib/session");
const { logSecurityEvent, EVENT } = require("../utils/securityLogger");
const {
  RESET_TTL_MS,
  RESEND_COOLDOWN_MS,
  EMAIL_REGEX,
  maskEmail,
  padResponseTime,
  findActiveAdminByEmail,
  checkSendEligibility,
  createAndSendReset,
  findResetStateByToken,
  toTokenStateError,
  verifyResetCode,
  completePasswordReset,
} = require("../services/auth/passwordReset.service");

const GENERIC_REQUEST_MESSAGE =
  "Վերականգնման կոդն ու հղումն ուղարկվել են էլ․ փոստին (10 րոպե)։";

exports.request = catchAsync(async (req, res, next) => {
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";

  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return next(
      new AppError("Մուտքագրեք վավեր էլ․ հասցե։", 400, "INVALID_EMAIL"),
    );
  }

  const startedAt = Date.now();
  const user = await findActiveAdminByEmail(email);
  if (user) {
    const eligibility = await checkSendEligibility(user.id, {
      allowSupersedeActive: true,
    });
    if (eligibility.allowed) {
      const result = await createAndSendReset(user, {
        ip: req.ip,
        triggerReason: "forgot_password",
        backgroundDelivery: true,
      });
      logSecurityEvent(EVENT.PASSWORD_RESET_REQUESTED, {
        userId: user.id,
        ip: req.ip,
        userAgent: req.headers?.["user-agent"],
        details: {
          triggerReason: "forgot_password",
          deliveryChannel: result.delivery?.deliveredVia || "queued",
        },
        req,
      });
    }
  }

  await padResponseTime(startedAt);
  res.status(200).json({
    status: "success",
    expiresInSeconds: RESET_TTL_MS / 1000,
    cooldownSeconds: RESEND_COOLDOWN_MS / 1000,
    message: GENERIC_REQUEST_MESSAGE,
  });
});

exports.validate = catchAsync(async (req, res, next) => {
  const token = typeof req.body?.token === "string" ? req.body.token : "";
  const state = await findResetStateByToken(token);
  if (state.status !== "valid") {
    return next(toTokenStateError(state.status));
  }

  res.status(200).json({
    status: "success",
    maskedEmail: maskEmail(state.record.email),
    expiresAt: state.record.expiresAt,
    remainingSeconds: state.remainingSeconds,
    verified: Boolean(state.record.verifiedAt),
  });
});

exports.verify = catchAsync(async (req, res, next) => {
  const token = typeof req.body?.token === "string" ? req.body.token : "";
  const code = req.body?.code;
  const state = await findResetStateByToken(token);
  if (state.status !== "valid") {
    return next(toTokenStateError(state.status));
  }

  const result = await verifyResetCode(state.record, state.user, code, req);
  if (result instanceof AppError) {
    return next(result);
  }

  res.status(200).json({
    status: "success",
    verified: true,
    expiresAt: state.record.expiresAt,
    remainingSeconds: state.remainingSeconds,
    message: "Վերականգնման կոդը հաստատվեց։ Այժմ մուտքագրեք նոր գաղտնաբառը։",
  });
});

exports.confirm = catchAsync(async (req, res, next) => {
  const token = typeof req.body?.token === "string" ? req.body.token : "";
  const state = await findResetStateByToken(token);
  if (state.status !== "valid") {
    return next(toTokenStateError(state.status));
  }

  const err = await completePasswordReset(
    state.record,
    state.user,
    {
      password: req.body?.password,
      passwordConfirm: req.body?.passwordConfirm,
    },
    req,
  );
  if (err) return next(err);

  sessionLib.clearSessionCookies(res, req);
  res.status(200).json({
    status: "success",
    message:
      "Գաղտնաբառը հաջողությամբ փոխվեց։ Այժմ կարող եք մուտք գործել նոր գաղտնաբառով։",
  });
});
