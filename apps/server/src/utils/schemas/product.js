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

module.exports = {
  validateProductBadge,
  validateProductSpecs,
  validateProductStringArray,
};
