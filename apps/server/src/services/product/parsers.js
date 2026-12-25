const sanitizeHtml = require("sanitize-html");
const AppError = require("../../utils/appError");
const { sanitizeMediaUrl } = require("../../security/sanitize");

function sanitizeDescriptionHtml(raw) {
  if (!raw) return "";
  return sanitizeHtml(String(raw).trim().slice(0, 20_000), {
    allowedTags: ["p", "br", "b", "strong", "i", "em", "u", "ul", "ol", "li", "div"],
    allowedAttributes: {},
  }).trim();
}

function parseBool(val) {
  if (typeof val === "boolean") return val;
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return undefined;
}

function parseJsonField(val, fallback) {
  if (val === undefined) return undefined;
  if (val === null || val === "") return fallback;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
}

function sanitizeGalleryField(val) {
  const parsed = parseJsonField(val, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((item) => sanitizeMediaUrl(String(item || "")))
    .filter(Boolean);
}

function parseStockValue(raw) {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || !Number.isInteger(raw) || raw < 0) {
      throw new AppError("Պահեստի մնացորդը պետք է լինի ամբողջ թիվ", 400);
    }
    return Math.min(1_000_000, raw);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) {
      throw new AppError("Պահեստի մնացորդը պետք է լինի ամբողջ թիվ", 400);
    }
    const num = Number(trimmed);
    if (!Number.isSafeInteger(num) || num < 0) {
      throw new AppError("Պահեստի մնացորդը պետք է լինի ամբողջ թիվ", 400);
    }
    return Math.min(1_000_000, num);
  }
  throw new AppError("Պահեստի մնացորդը պետք է լինի ամբողջ թիվ", 400);
}

function parseDiscountEndsAt(raw) {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "") return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    throw new AppError("Անվավեր զեղչի գործողության ժամկետ", 400);
  }
  return d;
}

function parseCostPrice(raw, finalPrice) {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "") return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0 || num > 100_000_000) {
    throw new AppError("Անվավեր ինքնարժեք", 400);
  }
  const rounded = Math.round(num);
  if (Number.isFinite(finalPrice) && finalPrice < rounded) {
    throw new AppError(
      `Վերջնական գինը (${Math.round(finalPrice)} ֏) չի կարող ցածր լինել ինքնարժեքից (${rounded} ֏)`,
      400,
    );
  }
  return rounded;
}

async function resolveUniqueSku(rawSku, repo) {
  const crypto = require("node:crypto");
  let candidate = typeof rawSku === "string" ? rawSku.trim().slice(0, 64) : "";
  for (let i = 0; i < 8; i++) {
    if (!candidate) {
      candidate = `pm-${crypto.randomBytes(4).toString("hex").slice(0, 7)}`;
    }
    const existing = await repo.findByIdentifier(candidate);
    if (!existing) return candidate;
    candidate = "";
  }
  return `pm-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`;
}

module.exports = {
  sanitizeDescriptionHtml,
  parseBool,
  parseJsonField,
  sanitizeGalleryField,
  parseStockValue,
  parseDiscountEndsAt,
  parseCostPrice,
  resolveUniqueSku,
};
