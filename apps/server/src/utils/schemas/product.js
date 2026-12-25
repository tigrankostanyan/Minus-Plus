"use strict";

const AppError = require("../appError");
const { isPlainObject, parseMaybeJson } = require("./primitives");

function validateProductBadge(raw) {
  if (raw === undefined || raw === null || raw === "") return null;
  const parsed = parseMaybeJson(raw, "badge");
  if (parsed === null) return null;
  if (typeof parsed === "string") {
    const t = parsed.trim();
    if (!t) return null;
    if (t.length > 60) throw new AppError("badge-ը չափազանց երկար է", 400);
    return t;
  }
  if (!isPlainObject(parsed)) {
    throw new AppError("Անվավեր badge ձևաչափ", 400);
  }
  const keys = Object.keys(parsed);
  if (keys.length > 6) {
    throw new AppError("Անվավեր badge ձևաչափ", 400);
  }
  const clean = {};
  for (const k of keys) {
    const v = parsed[k];
    if (typeof v !== "string" && typeof v !== "number" && typeof v !== "boolean") {
      throw new AppError("Անվավեր badge դաշտ", 400);
    }
    clean[String(k).slice(0, 30)] = typeof v === "string" ? v.trim().slice(0, 60) : v;
  }
  return clean;
}

function validateProductSpecs(raw) {
  if (raw === undefined || raw === null || raw === "") return {};
  const parsed = parseMaybeJson(raw, "specs");
  if (parsed === null) return {};
  if (!isPlainObject(parsed)) {
    throw new AppError("Անվավեր specs ձևաչափ", 400);
  }
  const entries = Object.entries(parsed);
  if (entries.length > 50) {
    throw new AppError("specs-ում առավելագույնը 50 դաշտ է թույլատրվում", 400);
  }
  const clean = {};
  for (const [k, v] of entries) {
    const key = String(k).trim();
    if (!key || key.length > 100) {
      throw new AppError("Անվավեր specs բանալի", 400);
    }
    if (v === null || v === undefined) continue;
    if (typeof v !== "string" && typeof v !== "number" && typeof v !== "boolean") {
      throw new AppError("specs արժեքները պետք է լինեն պարզ տիպի", 400);
    }
    clean[key] = typeof v === "string" ? v.trim().slice(0, 500) : v;
  }
  return clean;
}

function validateProductStringArray(raw, { fieldName, maxItems = 30, maxItemLen = 100 }) {
  if (raw === undefined || raw === null || raw === "") return [];
  const parsed = parseMaybeJson(raw, fieldName);
  if (parsed === null) return [];
  if (!Array.isArray(parsed)) {
    throw new AppError(`${fieldName}-ը պետք է լինի զանգված`, 400);
  }
  if (parsed.length > maxItems) {
    throw new AppError(`${fieldName}-ում առավելագույնը ${maxItems} տարր է թույլատրվում`, 400);
  }
  const out = [];
  for (const item of parsed) {
    if (typeof item !== "string") {
      throw new AppError(`${fieldName} տարրերը պետք է լինեն տեքստ`, 400);
    }
    const t = item.trim();
    if (!t) continue;
    if (t.length > maxItemLen) {
      throw new AppError(`${fieldName} տարրը չափազանց երկար է`, 400);
    }
    out.push(t);
  }
  return out;
}

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function normalizeHexColor(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return "";
  if (trimmed.length === 4) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

const MAX_VARIANT_PRICE = 100_000_000;

function isBlank(v) {
  return v === undefined || v === null || v === "";
}

// Optional per-variant selling fields (sku, price, oldPrice, unit, description).
// Errors always name the variant and the offending field.
function validateVariantSellingFields(item, label, seenSkus) {
  const out = {};
  const sku = String(item.sku ?? "").trim().slice(0, 64);
  if (sku) {
    if (!/^[\p{L}\p{N}._\-/]+$/u.test(sku)) {
      throw new AppError(`«${label}» տարբերակի sku դաշտը անվավեր է`, 400);
    }
    const key = sku.toLowerCase();
    if (seenSkus.has(key)) {
      throw new AppError(`«${label}» տարբերակի sku դաշտը կրկնվում է (${sku})`, 400);
    }
    seenSkus.add(key);
    out.sku = sku;
  }
  if (!isBlank(item.price)) {
    const price = Number(item.price);
    if (!Number.isInteger(price) || price <= 0 || price > MAX_VARIANT_PRICE) {
      throw new AppError(`«${label}» տարբերակի price դաշտը պետք է լինի դրական ամբողջ թիվ (֏)`, 400);
    }
    out.price = price;
  }
  if (!isBlank(item.oldPrice)) {
    const oldPrice = Number(item.oldPrice);
    if (out.price === undefined) {
      throw new AppError(`«${label}» տարբերակի oldPrice դաշտը պահանջում է price`, 400);
    }
    if (!Number.isInteger(oldPrice) || oldPrice <= out.price || oldPrice > MAX_VARIANT_PRICE) {
      throw new AppError(`«${label}» տարբերակի oldPrice դաշտը պետք է մեծ լինի price-ից`, 400);
    }
    out.oldPrice = oldPrice;
    if (!isBlank(item.discountEndsAt)) {
      const d = new Date(item.discountEndsAt);
      if (Number.isNaN(d.getTime())) {
        throw new AppError(`«${label}» տարբերակի discountEndsAt դաշտը անվավեր է`, 400);
      }
      out.discountEndsAt = d.toISOString();
    }
  }
  if (!isBlank(item.costPrice)) {
    const costPrice = Number(item.costPrice);
    if (!Number.isInteger(costPrice) || costPrice <= 0 || costPrice > MAX_VARIANT_PRICE) {
      throw new AppError(`«${label}» տարբերակի ինքնարժեքը պետք է լինի դրական ամբողջ թիվ (֏)`, 400);
    }
    if (out.price !== undefined && out.price < costPrice) {
      throw new AppError(
        `«${label}» տարբերակի վերջնական գինը (${out.price} ֏) չի կարող ցածր լինել ինքնարժեքից (${costPrice} ֏)`,
        400,
      );
    }
    out.costPrice = costPrice;
  }
  if (!isBlank(item.name)) {
    if (typeof item.name !== "string" || !item.name.trim() || item.name.trim().length > 255) {
      throw new AppError(`«${label}» տարբերակի անվանումը անվավեր է`, 400);
    }
    out.name = item.name.trim();
  }
  if (!isBlank(item.unit)) {
    if (typeof item.unit !== "string" || !item.unit.trim() || item.unit.trim().length > 100) {
      throw new AppError(`«${label}» տարբերակի unit դաշտը անվավեր է`, 400);
    }
    out.unit = item.unit.trim();
  }
  if (!isBlank(item.description)) {
    if (typeof item.description !== "string" || item.description.length > 5000) {
      throw new AppError(`«${label}» տարբերակի description դաշտը անվավեր է`, 400);
    }
    out.description = item.description;
  }
  return out;
}

function validateProductVariants(raw) {
  if (raw === undefined || raw === null || raw === "") return [];
  const parsed = parseMaybeJson(raw, "variants");
  if (parsed === null) return [];
  if (!Array.isArray(parsed)) {
    throw new AppError("variants-ը պետք է լինի զանգված", 400);
  }
  if (parsed.length > 20) {
    throw new AppError("Առավելագույնը 20 գույնի տարբերակ է թույլատրվում", 400);
  }
  const seenIds = new Set();
  const seenSkus = new Set();
  const out = [];
  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i];
    if (!isPlainObject(item)) {
      throw new AppError("Անվավեր տարբերակի ձևաչափ", 400);
    }
    const label = typeof item.label === "string" ? item.label.trim().slice(0, 80) : "";
    const color = normalizeHexColor(item.color);
    if (!label) {
      throw new AppError("Յուրաքանչյուր գույնի տարբերակի անվանումը պարտադիր է", 400);
    }
    if (!color) {
      throw new AppError(`«${label}» տարբերակի գույնի կոդը անվավեր է`, 400);
    }
    const rawStock = item.stock === undefined || item.stock === "" ? 0 : Number(item.stock);
    if (!Number.isInteger(rawStock) || rawStock < 0 || rawStock > 1_000_000) {
      throw new AppError(`«${label}» տարբերակի մնացորդը պետք է լինի ամբողջ թիվ (0+)`, 400);
    }
    let id = typeof item.id === "string" ? item.id.trim().slice(0, 64) : "";
    if (!id || seenIds.has(id)) {
      id = `v-${i + 1}`;
      while (seenIds.has(id)) {
        id = `v-${i + 1}-${seenIds.size + 1}`;
      }
    }
    seenIds.add(id);

    const entry = {
      id,
      label,
      color,
      stock: rawStock,
    };
    Object.assign(entry, validateVariantSellingFields(item, label, seenSkus));
    if (Array.isArray(item.slideIndices)) {
      const cleanIndices = Array.from(
        new Set(
          item.slideIndices
            .map((n) => Number(n))
            .filter((n) => Number.isInteger(n) && n >= 0 && n < 30),
        ),
      ).slice(0, 10);
      if (cleanIndices.length > 0) {
        entry.slideIndices = cleanIndices;
        entry.slideIndex = cleanIndices[0];
      }
    }
    if (
      entry.slideIndex === undefined &&
      item.slideIndex !== undefined &&
      item.slideIndex !== null &&
      item.slideIndex !== ""
    ) {
      const idx = Number(item.slideIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx < 30) {
        entry.slideIndex = idx;
        entry.slideIndices = [idx];
      }
    }
    if (Array.isArray(item.images)) {
      const cleanImages = item.images
        .filter((u) => typeof u === "string" && u.trim())
        .map((u) => u.trim().slice(0, 500))
        .filter((u) => u.startsWith("/") || /^https?:\/\//i.test(u))
        .slice(0, 10);
      if (cleanImages.length > 0) {
        entry.images = cleanImages;
        entry.image = cleanImages[0];
      }
    }
    if (!entry.image && typeof item.image === "string" && item.image.trim()) {
      const img = item.image.trim().slice(0, 500);
      if (img.startsWith("/") || /^https?:\/\//i.test(img)) {
        entry.image = img;
      }
    }
    out.push(entry);
  }
  return out;
}

module.exports = {
  validateProductBadge,
  validateProductSpecs,
  validateProductStringArray,
  validateProductVariants,
};
