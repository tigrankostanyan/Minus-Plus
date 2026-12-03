"use strict";
const crypto = require("crypto");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const Email = require("../utils/Email");
const {
  createSessionAndSetCookies,
  revokeAllUserSessions,
} = require("../lib/session");
const { logSecurityEvent, EVENT } = require("../utils/securityLogger");
const DB = require("../models");
const { User, EmailChangeRequest } = DB.models;
const { Op } = DB.Sequelize;

const CODE_TTL_MS = 10 * 60 * 1000;
const VERIFIED_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getHmacSecret() {
  const base = process.env.JWT_SECRET || process.env.CSRF_SECRET;
  if (!base || base.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET or CSRF_SECRET (>=32 chars) must be configured in production");
    }
    return "dev-only-email-change-hmac-secret-do-not-use-in-prod";
  }
  return crypto.createHash("sha256").update(`email-change-hmac:${base}`).digest("hex");
}

function hashEmailCode(userId, oldEmail, code) {
  return crypto
    .createHmac("sha256", getHmacSecret())
    .update(`email-change:${userId}:${String(oldEmail).toLowerCase()}:${code}`)
    .digest("hex");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function maskEmail(email) {
  const [local = "", domain = ""] = String(email || "").split("@");
  if (!domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"*".repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

// POST /api/v1/user/email-change/request
exports.request = catchAsync(async (req, res, next) => {
  const user = await User.findByPk(req.user.id);
  if (!user) {
    return next(new AppError("Օգտատերը չի գտնվել։", 404));
  }

  const passwordCurrent = String(req.body?.passwordCurrent || "");
  const passwordValid = await user.correctPassword(passwordCurrent);
  if (!passwordValid) {
    logSecurityEvent(
      EVENT.EMAIL_CHANGE_FAILED,
      {
        userId: user.id,
        ip: req.ip,
        userAgent: req.headers["user-agent"],
        details: { stage: "request", reason: "invalid_password" },
        req,
      },
      "warn",
    );
    return next(
      new AppError("Ընթացիկ գաղտնաբառը սխալ է։", 401, "INVALID_PASSWORD"),
    );
  }

  if (user.mfaEnabledAt) {
    const totpCode = String(req.body?.totpCode || req.body?.code || "");
    const mfaCheck = await require("./mfa").verifyAndConsumeTotp(
      user,
      totpCode,
    );
    if (!mfaCheck.valid) {
      logSecurityEvent(
        EVENT.EMAIL_CHANGE_FAILED,
        {
          userId: user.id,
          ip: req.ip,
          userAgent: req.headers["user-agent"],
          details: { stage: "request", reason: `mfa_${mfaCheck.reason}` },
          req,
        },
        "warn",
      );
      return next(
        new AppError(
          mfaCheck.reason === "replayed"
            ? "Այս կոդն արդեն օգտագործվել է։ Սպասեք հաջորդ կոդին։"
            : "Google Authenticator-ի կոդը սխալ է կամ ժամկետանց։",
          400,
          "MFA_INVALID_CODE",
        ),
      );
    }
    user.mfaVerifiedAt = new Date();
    await user.save({ fields: ["mfaVerifiedAt"] });
  }

  const latest = await EmailChangeRequest.findOne({
    where: {
      userId: user.id,
      consumedAt: null,
    },
    order: [["createdAt", "DESC"]],
  });

  if (latest) {
    const elapsedMs = Date.now() - new Date(latest.lastSentAt).getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      return res.status(429).json({
        status: "fail",
        code: "EMAIL_CHANGE_COOLDOWN",
        retryAfter: waitSeconds,
        message: `Խնդրում ենք սպասել ${waitSeconds} վայրկյան՝ նոր կոդ ուղարկելու համար։`,
      });
    }
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const oldEmail = user.email.trim().toLowerCase();
  const now = new Date();

  await EmailChangeRequest.destroy({
    where: { userId: user.id, consumedAt: null },
  });

  const record = await EmailChangeRequest.create({
    userId: user.id,
    oldEmail,
    codeHash: hashEmailCode(user.id, oldEmail, code),
    codeExpiresAt: new Date(now.getTime() + CODE_TTL_MS),
    attempts: 0,
    lastSentAt: now,
    ipAddress: req.ip || null,
  });

  let delivery;
  try {
    delivery = await new Email(user).sendEmailChangeCode(code, 10);
  } catch (err) {
    await record.destroy().catch(() => {});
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

// POST /api/v1/user/email-change/verify
exports.verify = catchAsync(async (req, res, next) => {
  const user = await User.findByPk(req.user.id);
  if (!user) {
    return next(new AppError("Օգտատերը չի գտնվել։", 404));
  }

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
  const record = await EmailChangeRequest.findOne({
    where: {
      userId: user.id,
      oldEmail,
      consumedAt: null,
      codeHash: { [Op.ne]: null },
    },
    order: [["createdAt", "DESC"]],
  });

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
    record.attempts += 1;
    const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - record.attempts);
    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
      await record.destroy().catch(() => {});
    } else {
      await record.save({ fields: ["attempts"] });
    }

    logSecurityEvent(
      EVENT.EMAIL_CHANGE_FAILED,
      {
        userId: user.id,
        ip: req.ip,
        userAgent: req.headers["user-agent"],
        details: { stage: "verify", reason: "invalid_code", remaining },
        req,
      },
      "warn",
    );

    if (remaining === 0) {
      return next(
        new AppError(
          "Սխալ փորձերի սահմանաչափը սպառվել է։ Խնդրում ենք նոր կոդ պահանջել։",
          429,
          "EMAIL_CHANGE_CODE_LOCKED",
        ),
      );
    }

    return next(
      new AppError(
        `Հաստատման կոդը սխալ է։ Մնացել է ${remaining} փորձ։`,
        400,
        "EMAIL_CHANGE_INVALID_CODE",
      ),
    );
  }

  const verificationToken = crypto.randomBytes(32).toString("hex");
  record.codeHash = null;
  record.codeExpiresAt = null;
  record.verifiedTokenHash = hashToken(verificationToken);
  record.verifiedExpiresAt = new Date(Date.now() + VERIFIED_TTL_MS);
  await record.save({
    fields: [
      "codeHash",
      "codeExpiresAt",
      "verifiedTokenHash",
      "verifiedExpiresAt",
    ],
  });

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

// POST /api/v1/user/email-change/confirm
exports.confirm = catchAsync(async (req, res, next) => {
  const user = await User.findByPk(req.user.id);
  if (!user) {
    return next(new AppError("Օգտատերը չի գտնվել։", 404));
  }

  const verificationToken = String(req.body?.verificationToken || "").trim();
  const newEmail = String(req.body?.newEmail || "")
    .trim()
    .toLowerCase();

  if (!newEmail || newEmail.length > 254 || !EMAIL_REGEX.test(newEmail)) {
    return next(
      new AppError(
        "Մուտքագրեք վավեր էլ․ հասցե։",
        400,
        "INVALID_EMAIL",
      ),
    );
  }

  const oldEmail = user.email.trim().toLowerCase();
  const record = await EmailChangeRequest.findOne({
    where: {
      userId: user.id,
      oldEmail,
      consumedAt: null,
      verifiedTokenHash: { [Op.ne]: null },
    },
    order: [["createdAt", "DESC"]],
  });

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

  const previousEmail = user.email;
  user.email = newEmail;
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  await user.save({ fields: ["email", "sessionVersion"] });

  record.consumedAt = new Date();
  record.verifiedTokenHash = null;
  await record.save({ fields: ["consumedAt", "verifiedTokenHash"] });

  await revokeAllUserSessions(user.id, "admin_action");
  await createSessionAndSetCookies(user, req, res);

  logSecurityEvent(EVENT.EMAIL_CHANGED, {
    userId: user.id,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    details: { previousEmail, newEmail },
    req,
  });

  // Best-effort security alert to the old email address.
  new Email({ name: user.name, email: previousEmail })
    .sendEmailChangedNotice(newEmail)
    .catch(() => {});

  const fullUser =
    (await User.findByPk(user.id, {
      include: [{ model: DB.models.File, as: "files" }],
    })) || user;
  const { safeUserDTO } = require("./auth");

  res.status(200).json({
    status: "success",
    user: safeUserDTO(fullUser),
    message: "Էլ․ հասցեն հաջողությամբ փոխվեց։",
  });
});
