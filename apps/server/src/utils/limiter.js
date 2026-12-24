const crypto = require("crypto");
const rateLimit = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const { logSecurityEvent, EVENT } = require("./securityLogger");
const redis = require("./redisClient");
const { recordAbuse } = require("../middleware/ipBlacklist");

// Share rate-limit counters across replicas via Redis in production.
const isProduction = process.env.NODE_ENV === "production";
const isDev = !isProduction;
function makeRateLimitStore(prefix) {
  if (!isProduction) return undefined;
  const store = new RedisStore({
    prefix,
    // Defer sendCommand so constructor-time SCRIPT LOAD never throws synchronously while Redis connects.
    sendCommand: (...args) => Promise.resolve().then(() => redis.sendCommand(args)),
  });
  // Suppress unhandled rejection on initial script load; retried on first request.
  store.incrementScriptSha.catch(() => {});
  store.getScriptSha.catch(() => {});
  return store;
}

function retryAfterSeconds(options) {
  return Math.max(1, Math.ceil(options.windowMs / 1000));
}

const LOOPBACK_IPS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

function isInternalSsrRequest(req) {
  const ip = String(req.ip || req.socket?.remoteAddress || "").trim();
  if (!LOOPBACK_IPS.has(ip)) return false;
  // The shared secret is mandatory: a static User-Agent is trivially forgeable.
  const configuredSecret = String(process.env.INTERNAL_SSR_SECRET || "").trim();
  if (!configuredSecret) return false;
  const headerSecret = String(req.headers["x-internal-ssr-secret"] || "").trim();
  if (!headerSecret || headerSecret.length !== configuredSecret.length) return false;
  return crypto.timingSafeEqual(Buffer.from(headerSecret), Buffer.from(configuredSecret));
}

function buildLimiter({
  windowMs,
  max,
  message,
  error = "rate_limit_exceeded",
  event = EVENT.RATE_LIMIT_HIT,
  details = {},
  passOnStoreError = !isProduction,
  skip,
  escalateAbuse = true,
}) {
  const msgHash = crypto
    .createHash("sha256")
    .update(String(message))
    .digest("hex")
    .slice(0, 8);
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError,
    ...(typeof skip === "function" ? { skip } : {}),
    store: makeRateLimitStore(
      `rl:${String(message).replace(/[^a-z0-9]+/gi, "_").slice(0, 24)}:${msgHash}:${max}:${windowMs}:`,
    ),
    handler: (req, res, next, options) => {
      logSecurityEvent(
        event,
        {
          ip: req.ip,
          userAgent: req.headers["user-agent"],
          details: {
            route: req.originalUrl,
            limit: options.max,
            windowMs: options.windowMs,
            ...details,
          },
          req,
        },
        "warn",
      );
      if (escalateAbuse) {
        recordAbuse(req.ip, `rate_limit:${req.originalUrl}`).catch(() => {});
      }
      res.status(429).json({
        status: "fail",
        error,
        message,
        retryAfter: retryAfterSeconds(options),
      });
    },
  });
}

const loginLimiter = buildLimiter({
  windowMs: 60 * 60 * 1000,
  max: isDev ? 50 : 10,
  message:
    "Այս IP-ից չափազանց շատ մուտքի փորձեր են կատարվել։ Խնդրում ենք փորձել կրկին 1 ժամից։",
});
const refreshLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many token refresh requests, please try again later",
});
// MFA challenge step: separate budget so TOTP typos cannot exhaust login limits.
const mfaChallengeLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  error: "mfa_rate_limit",
  message: "Too many verification attempts. Please try again later.",
  details: { type: "mfa" },
});
const contactLimiter = buildLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message:
    "Too many contact submissions from this IP, please try again in an hour",
});
const orderLimiter = buildLimiter({
  windowMs: 60 * 60 * 1000,
  max: 60,
  passOnStoreError: true,
  escalateAbuse: false,
  message: "Too many order requests from this IP, please try again in an hour",
});
const csrfTokenLimiter = buildLimiter({
  windowMs: 60 * 1000,
  max: isDev ? 400 : 250,
  passOnStoreError: true,
  escalateAbuse: false,
  message: "Too many CSRF token requests. Please wait a moment.",
});
const emailChangeRequestLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  error: "email_change_rate_limit",
  message: "Չափազանց շատ հարցումներ։ Խնդրում ենք փորձել 15 րոպեից։",
  details: { type: "email_change_request" },
});
const emailChangeVerifyLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  error: "email_change_verify_rate_limit",
  message: "Չափազանց շատ փորձեր։ Խնդրում ենք փորձել 15 րոպեից։",
  details: { type: "email_change_verify" },
});
const passwordResetRequestLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 30 : 5,
  error: "password_reset_rate_limit",
  message: "Չափազանց շատ վերականգնման հարցումներ։ Խնդրում ենք փորձել 15 րոպեից։",
  details: { type: "password_reset_request" },
});
const passwordResetVerifyLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 50 : 15,
  error: "password_reset_verify_rate_limit",
  message: "Չափազանց շատ հաստատման փորձեր։ Խնդրում ենք փորձել 15 րոպեից։",
  details: { type: "password_reset_verify" },
});
const apiLimiter = buildLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5000,
  skip: isInternalSsrRequest,
  passOnStoreError: true,
  escalateAbuse: false,
  message:
    "Այս IP-ից չափազանց շատ հարցումներ են ուղարկվել, խնդրում ենք կրկին փորձել մեկ ժամից։",
});
module.exports = {
  buildLimiter,
  isInternalSsrRequest,
  loginLimiter,
  mfaChallengeLimiter,
  refreshLimiter,
  contactLimiter,
  orderLimiter,
  csrfTokenLimiter,
  emailChangeRequestLimiter,
  emailChangeVerifyLimiter,
  passwordResetRequestLimiter,
  passwordResetVerifyLimiter,
  apiLimiter,
};
