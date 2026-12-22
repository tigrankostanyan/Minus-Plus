"use strict";

const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const { logSecurityEvent, EVENT } = require("../utils/securityLogger");
const DB = require("../models");
const { safeUserDTO } = require("../services/auth/authHelpers.service");
const {
  CODE_TTL_MS,
  VERIFIED_TTL_MS,
  RESEND_COOLDOWN_MS,
  MAX_VERIFY_ATTEMPTS,
  EMAIL_REGEX,
  hashEmailCode,
  hashToken,
  timingSafeHexEqual,
  maskEmail,
  verifyRequestCredentials,
  checkResendCooldown,
  createAndSendChangeCode,
  findActiveCodeRequest,
  recordInvalidCodeAttempt,
  issueVerificationToken,
  findVerifiedChangeRequest,
  applyEmailChange,
} = require("../services/auth/emailChange.service");

const { User } = DB.models;
const { Op } = DB.Sequelize;

exports.request = catchAsync(async (req, res, next) => {
  const user = await User.findByPk(req.user.id);
  if (!user) return next(new AppError("Օգտատերը չի գտնվել։", 404));

  const credErr = await verifyRequestCredentials(user, req);
  if (credErr) return next(credErr);

  const cooldown = await checkResendCooldown(user.id);
  if (cooldown.blocked) {
    return res.status(429).json({
      status: "fail",
      code: "EMAIL_CHANGE_COOLDOWN",
      retryAfter: cooldown.waitSeconds,
      message: `Խնդրում ենք սպասել ${cooldown.waitSeconds} վայրկյան՝ նոր կոդ ուղարկելու համար։`,
    });
  }

  let delivery;
  try {
    delivery = await createAndSendChangeCode(user, req.ip);
  } catch (err) {
    return next(err);
  }

  logSecurityEvent(EVENT.EMAIL_CHANGE_REQUESTED, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    details: { deliveryChannel: delivery?.deliveredVia || "email" },
    req,
  });

  res.status(200).json({
    status: "success",
    email: user.email,
    maskedEmail: maskEmail(user.email),
    expiresInSeconds: CODE_TTL_MS / 1000,
    cooldownSeconds: RESEND_COOLDOWN_MS / 1000,
    deliveryChannel: delivery?.deliveredVia || "email",
  });
});

exports.verify = catchAsync(async (req, res, next) => {
  const user = await User.findByPk(req.user.id);
  if (!user) return next(new AppError("Օգտատերը չի գտնվել։", 404));

  const code = String(req.body?.code || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) {
    return next(
      new AppError(
        "Մուտքագրեք 6-նիշանոց հաստատման կոդը։",
        400,
        "EMAIL_CHANGE_INVALID_CODE",
      ),
    );
  }

  const oldEmail = user.email.trim().toLowerCase();
  const record = await findActiveCodeRequest(user.id, oldEmail);
  if (
    !record ||
    !record.codeExpiresAt ||
    new Date() > new Date(record.codeExpiresAt)
  ) {
    return next(
      new AppError(
        "Հաստատման կոդը ժամկետանց է կամ գոյություն չունի։ Խնդրում ենք նոր կոդ պահանջել։",
        400,
        "EMAIL_CHANGE_CODE_EXPIRED",
      ),
    );
  }

  if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
    await record.destroy().catch(() => {});
    return next(
      new AppError(
        "Սխալ փորձերի սահմանաչափը սպառվել է։ Խնդրում ենք նոր կոդ պահանջել։",
        429,
        "EMAIL_CHANGE_CODE_LOCKED",
      ),
    );
  }

  const expectedHash = hashEmailCode(user.id, oldEmail, code);
  if (!timingSafeHexEqual(expectedHash, record.codeHash)) {
    return next(await recordInvalidCodeAttempt(record, user, req));
  }

  const verificationToken = await issueVerificationToken(record);

  logSecurityEvent(EVENT.EMAIL_CHANGE_VERIFIED, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    req,
  });

  res.status(200).json({
    status: "success",
    verificationToken,
    expiresInSeconds: VERIFIED_TTL_MS / 1000,
  });
});

exports.confirm = catchAsync(async (req, res, next) => {
  const user = await User.findByPk(req.user.id);
  if (!user) return next(new AppError("Օգտատերը չի գտնվել։", 404));

  const verificationToken = String(req.body?.verificationToken || "").trim();
  const newEmail = String(req.body?.newEmail || "")
    .trim()
    .toLowerCase();

  if (!newEmail || newEmail.length > 254 || !EMAIL_REGEX.test(newEmail)) {
    return next(
      new AppError("Մուտքագրեք վավեր էլ․ հասցե։", 400, "INVALID_EMAIL"),
    );
  }

  const oldEmail = user.email.trim().toLowerCase();
  const record = await findVerifiedChangeRequest(user.id, oldEmail);
  if (
    !record ||
    !record.verifiedExpiresAt ||
    new Date() > new Date(record.verifiedExpiresAt) ||
    !timingSafeHexEqual(hashToken(verificationToken), record.verifiedTokenHash)
  ) {
    logSecurityEvent(
      EVENT.EMAIL_CHANGE_FAILED,
      {
        userId: user.id,
        ip: req.ip,
        userAgent: req.headers["user-agent"],
        details: { stage: "confirm", reason: "invalid_or_expired_token" },
        req,
      },
      "warn",
    );
    return next(
      new AppError(
        "Հաստատման ժամկետը լրացել է։ Խնդրում ենք կրկնել գործընթացը։",
        400,
        "EMAIL_CHANGE_TOKEN_INVALID",
      ),
    );
  }

  if (newEmail === oldEmail) {
    return next(
      new AppError(
        "Նոր էլ․ հասցեն չի կարող համընկնել ընթացիկի հետ։",
        400,
        "EMAIL_SAME",
      ),
    );
  }

  const existing = await User.scope("withDeleted").findOne({
    where: { email: newEmail, id: { [Op.ne]: user.id } },
  });
  if (existing) {
    return next(
      new AppError(
        "Այս էլ․ հասցեն արդեն գրանցված է համակարգում։",
        409,
        "EMAIL_EXISTS",
      ),
    );
  }

  const { previousEmail, fullUser } = await applyEmailChange(
    user,
    record,
    newEmail,
    req,
    res,
  );

  logSecurityEvent(EVENT.EMAIL_CHANGED, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    details: { previousEmail, newEmail },
    req,
  });

  res.status(200).json({
    status: "success",
    user: safeUserDTO(fullUser),
    message: "Էլ․ հասցեն հաջողությամբ փոխվեց։",
  });
});
