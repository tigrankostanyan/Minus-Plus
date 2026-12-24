"use strict";

const AppError = require("./appError");
const {
  EMAIL_RE,
  isPlainObject,
  parseMaybeJson,
  assertHttpsUrlOrEmpty,
} = require("./schemas/primitives");
const {
  validateProductBadge,
  validateProductSpecs,
  validateProductStringArray,
  validateProductVariants,
} = require("./schemas/product");

const ALLOWED_CONTACT_FIELDS = [
  "companyName",
  "phone",
  "email",
  "address",
  "workHours",
  "workingHours",
  "freeDeliveryThreshold",
  "freeDeliveryMaxKm",
  "maxDeliveryDistanceKm",
  "deliveryFee",
  "deliveryFeePerKm",
  "storeLat",
  "storeLng",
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

    if (key === "freeDeliveryThreshold" || key === "deliveryFee" || key === "deliveryFeePerKm") {
      const n = Number(val);
      const maxVal = key === "deliveryFeePerKm" ? 1_000_000 : 10_000_000;
      if (!Number.isFinite(n) || n < 0 || n > maxVal) {
        throw new AppError(`Անվավեր թվային արժեք (${key})`, 400);
      }
      out[key] = Math.round(n);
      continue;
    }

    if (key === "maxDeliveryDistanceKm") {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 1 || n > 1000) {
        throw new AppError(`Անվավեր թվային արժեք (${key})`, 400);
      }
      out[key] = Math.round(n);
      continue;
    }

    if (key === "freeDeliveryMaxKm") {
      if (val === null || val === "") {
        out[key] = null;
        continue;
      }
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0 || n > 1000) {
        throw new AppError(`Անվավեր թվային արժեք (${key})`, 400);
      }
      out[key] = n === 0 ? null : Math.round(n * 10) / 10;
      continue;
    }

    if (key === "storeLat" || key === "storeLng") {
      if (val === null || val === "") {
        out[key] = null;
        continue;
      }
      const n = Number(val);
      const limit = key === "storeLat" ? 90 : 180;
      if (!Number.isFinite(n) || n < -limit || n > limit) {
        throw new AppError(`Անվավեր կոորդինատ (${key})`, 400);
      }
      out[key] = Number(n.toFixed(7));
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
  validateProductVariants,
};
