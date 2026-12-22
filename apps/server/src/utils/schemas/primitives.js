"use strict";

const AppError = require("../appError");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

module.exports = {
  EMAIL_RE,
  isPlainObject,
  parseMaybeJson,
  assertHttpsUrlOrEmpty,
};
