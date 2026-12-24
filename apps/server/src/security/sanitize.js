const sanitizeHtml = require("sanitize-html");
const hpp = require("hpp");
const MAX_DEPTH = 20;
// Custom MongoDB NoSQL Injection Prevention (without deprecated package)
const mongoSanitizeMiddleware = (req, res, next) => {
  const sanitize = (obj, path = "", depth = 0) => {
    if (!obj || typeof obj !== "object" || depth >= MAX_DEPTH) return obj;
    Object.keys(obj).forEach((key) => {
      if (key.startsWith("$")) {
        console.warn(`[Security] Removed MongoDB operator: ${key}`);
        delete obj[key];
      } else if (typeof obj[key] === "object") {
        sanitize(obj[key], `${path}.${key}`, depth + 1);
      }
    });
    return obj;
  };
  if (req.body) req.body = sanitize(req.body);
  if (req.query) req.query = sanitize(req.query);
  next();
};
const sanitizeXss = (value) => {
  if (typeof value !== "string") return value;
  return sanitizeHtml(value, {
    allowedTags: [], // No HTML tags allowed
    allowedAttributes: {},
    textFilter: (text) => text,
  });
};
const sanitizeRichTextXss = (value) => {
  if (typeof value !== "string") return value;
  return sanitizeHtml(value, {
    allowedTags: ["p", "br", "b", "strong", "i", "em", "u", "ul", "ol", "li", "div"],
    allowedAttributes: {},
  });
};
const SKIP_XSS_KEYS = new Set([
  "password",
  "passwordConfirm",
  "passwordCurrent",
  "token",
  "code",
  "totpCode",
  "recoveryCode",
  "verificationToken",
  "map_iframe",
]);
const URL_XSS_KEYS = new Set([
  "image",
  "image_url",
  "logo_url",
  "instagram",
  "facebook",
  "telegram",
  "whatsapp",
  "mapUrl",
]);

const isSafeMediaUrl = (value) =>
  typeof value === "string" &&
  (value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("/images/"));

const sanitizeMediaUrl = (value) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (trimmed === "") return "";
  if (isSafeMediaUrl(trimmed) && !/[<>"']/.test(trimmed)) {
    return trimmed;
  }
  const stripped = trimmed.replace(/[\u0000-\u001f\s]+/g, "").toLowerCase();
  if (
    stripped.startsWith("javascript:") ||
    stripped.startsWith("vbscript:") ||
    stripped.startsWith("data:")
  ) {
    return "";
  }
  return sanitizeXss(trimmed);
};

const xssMiddleware = (req, res, next) => {
  const isProductRoute =
    typeof req.path === "string" && req.path.startsWith("/api/v1/products");
  const sanitize = (obj, parentKey = "", depth = 0) => {
    if (!obj || typeof obj !== "object" || depth >= MAX_DEPTH) return obj;
    Object.keys(obj).forEach((key) => {
      if (SKIP_XSS_KEYS.has(key)) return;
      if (isProductRoute && depth === 0 && key === "description" && typeof obj[key] === "string") {
        obj[key] = sanitizeRichTextXss(obj[key]);
        return;
      }
      if (URL_XSS_KEYS.has(key) && typeof obj[key] === "string") {
        obj[key] = sanitizeMediaUrl(obj[key]);
        return;
      }
      if (Array.isArray(obj) && parentKey === "gallery" && typeof obj[key] === "string") {
        obj[key] = sanitizeMediaUrl(obj[key]);
        return;
      }
      if (typeof obj[key] === "string") {
        obj[key] = sanitizeXss(obj[key]);
      } else if (typeof obj[key] === "object") {
        sanitize(obj[key], Array.isArray(obj) ? parentKey : key, depth + 1);
      }
    });
    return obj;
  };
  if (req.body) req.body = sanitize(req.body);
  if (req.query) req.query = sanitize(req.query);
  next();
};
const hppOptions = {
  whitelist: [
    "sort",
    "fields",
    "role",
    "status",
  ],
};
const hppMiddleware = hpp(hppOptions);
const preventPrototypePollution = (req, res, next) => {
  const forbiddenKeys = ["__proto__", "constructor", "prototype"];
  const sanitize = (obj, depth = 0) => {
    if (obj && typeof obj === "object" && depth < MAX_DEPTH) {
      Object.keys(obj).forEach((key) => {
        if (forbiddenKeys.includes(key)) {
          delete obj[key];
        } else if (typeof obj[key] === "object") {
          sanitize(obj[key], depth + 1);
        }
      });
    }
  };
  if (req.body) sanitize(req.body);
  if (req.query) sanitize(req.query);
  next();
};
module.exports = {
  mongoSanitize: mongoSanitizeMiddleware,
  xss: xssMiddleware,
  hpp: hppMiddleware,
  preventPrototypePollution,
  sanitizeMediaUrl,
};