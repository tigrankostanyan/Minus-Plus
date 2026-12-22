"use strict";

const AppError = require("./appError");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const ALLOWED_CONTACT_FIELDS = [
  "companyName",
  "phone",
  "email",
  "address",
  "workHours",
  "workingHours",
  "freeDeliveryThreshold",
  "deliveryFee",
  "defaultDeliveryDistrict",
  "deliveryDistricts",
  "instagram",
  "facebook",
  "telegram",
  "whatsapp",
  "mapUrl",
  "map_iframe",
  "description",
];

const CONTACT_HTTPS_URL_FIELDS = new Set([
  "instagram",
  "facebook",
  "telegram",
  "whatsapp",
  "mapUrl",
  "map_iframe",
]);

function isPlainObject(val) {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}

function parseMaybeJson(val, fieldName) {
  if (typeof val !== "string") return val;
  const trimmed = val.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    throw new AppError(`Անվավեր JSON ձևաչափ (${fieldName})`, 400);
  }
}

function assertHttpsUrlOrEmpty(val, fieldName) {
  if (val === null || val === "") return "";
  if (typeof val !== "string") {
    throw new AppError(`Անվավեր հղում (${fieldName})`, 400);
  }
  const trimmed = val.trim();
  if (!trimmed) return "";
  if (trimmed.length > 500) {
    throw new AppError(`Հղումը չափազանց երկար է (${fieldName})`, 400);
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError(`Անվավեր HTTPS հղում (${fieldName})`, 400);
  }
  if (parsed.protocol !== "https:") {
    throw new AppError(`Թույլատրվում են միայն https:// հղումներ (${fieldName})`, 400);
  }
  return trimmed;
}

function validateContactMessagePayload(body) {
  if (!isPlainObject(body)) {
    throw new AppError("Պարտադիր դաշտեր բացակայում են", 400);
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const lastname =
    body.lastname === undefined || body.lastname === null || body.lastname === ""
      ? null
      : typeof body.lastname === "string"
        ? body.lastname.trim()
        : null;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const subject =
    body.subject === undefined || body.subject === null || body.subject === ""
      ? null
      : typeof body.subject === "string"
        ? body.subject.trim()
        : null;
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!name || !email || !phone || !message) {
    throw new AppError("Պարտադիր դաշտեր բացակայում են", 400);
  }
  if (name.length < 1 || name.length > 100) {
    throw new AppError("Անունը պետք է լինի 1-100 նիշ", 400);
  }
  if (lastname !== null && lastname.length > 100) {
    throw new AppError("Ազգանունը չափազանց երկար է (առավելագույնը 100 նիշ)", 400);
  }
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    throw new AppError("Խնդրում ենք մուտքագրել վավեր էլ․ հասցե", 400);
  }
  if (phone.length > 50 || phone.replace(/\D/g, "").length < 8) {
    throw new AppError("Մուտքագրեք վավեր հեռախոսահամար (առնվազն 8 թվանշան)", 400);
  }
  if (subject !== null && subject.length > 200) {
    throw new AppError("Թեման չափազանց երկար է (առավելագույնը 200 նիշ)", 400);
  }
  if (message.length > 5000) {
    throw new AppError("Հաղորդագրությունը չափազանց երկար է (առավելագույնը 5000 նիշ)", 400);
  }

  return {
    name,
    lastname: lastname || null,
    email,
    phone,
    subject: subject || null,
    message,
  };
}

function validateContactUpdatePayload(body) {
  if (!isPlainObject(body)) {
    throw new AppError("Անվավեր տվյալներ", 400);
  }

  const out = {};
  for (const key of ALLOWED_CONTACT_FIELDS) {
    if (body[key] === undefined) continue;
    const val = body[key];

    if (CONTACT_HTTPS_URL_FIELDS.has(key)) {
      out[key] = assertHttpsUrlOrEmpty(val, key);
      continue;
    }

    if (key === "freeDeliveryThreshold" || key === "deliveryFee") {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0 || n > 10_000_000) {
        throw new AppError(`Անվավեր թվային արժեք (${key})`, 400);
      }
      out[key] = Math.round(n);
      continue;
    }

    if (key === "deliveryDistricts") {
      const parsed = parseMaybeJson(val, key);
      if (parsed === null) {
        out[key] = [];
        continue;
      }
      if (!Array.isArray(parsed) || parsed.length > 100) {
        throw new AppError("deliveryDistricts-ը պետք է լինի զանգված (առավելագույնը 100)", 400);
      }
      const cleaned = [];
      for (const entry of parsed) {
        if (typeof entry !== "string") {
          throw new AppError("deliveryDistricts տարրերը պետք է լինեն տեքստ", 400);
        }
        const t = entry.trim();
        if (!t) continue;
        if (t.length > 100) {
          throw new AppError("Տարածքի անվանումը չափազանց երկար է", 400);
        }
        cleaned.push(t);
      }
      out[key] = cleaned;
      continue;
    }

    if (key === "workingHours") {
      const parsed = parseMaybeJson(val, key);
      if (parsed === null) {
        out[key] = null;
        continue;
      }
      if (!isPlainObject(parsed) || Object.keys(parsed).length > 14) {
        throw new AppError("Անվավեր workingHours ձևաչափ", 400);
      }
      out[key] = parsed;
      continue;
    }

    if (key === "email") {
      if (val === null || val === "") {
        out[key] = "";
      } else if (typeof val === "string") {
        const trimmed = val.trim().toLowerCase();
        if (trimmed && (trimmed.length > 254 || !EMAIL_RE.test(trimmed))) {
          throw new AppError("Անվավեր էլ․ հասցե", 400);
        }
        out[key] = trimmed;
      } else {
        throw new AppError("Անվավեր էլ․ հասցե", 400);
      }
      continue;
    }

    // String fields: phone, address, workHours, description
    if (val === null) {
      out[key] = "";
      continue;
    }
    if (typeof val !== "string") {
      throw new AppError(`Անվավեր տեքստային դաշտ (${key})`, 400);
    }
    const maxLen =
      key === "description"
        ? 2000
        : key === "address"
          ? 500
          : key === "defaultDeliveryDistrict"
            ? 100
            : 150;
    const trimmed = val.trim();
    if (trimmed.length > maxLen) {
      throw new AppError(`${key} դաշտը չափազանց երկար է`, 400);
    }
    out[key] = trimmed;
  }

  return out;
}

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

module.exports = {
  EMAIL_RE,
  ALLOWED_CONTACT_FIELDS,
  CONTACT_HTTPS_URL_FIELDS,
  assertHttpsUrlOrEmpty,
  validateContactMessagePayload,
  validateContactUpdatePayload,
  validateProductBadge,
  validateProductSpecs,
  validateProductStringArray,
};
