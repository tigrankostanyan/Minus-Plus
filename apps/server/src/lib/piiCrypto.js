"use strict";

const crypto = require("crypto");
const { normalizeArmenianPhone } = require("../utils/phone");

const PREFIX = "enc:v1:";
const IV_BYTES = 12;
let _cachedSearchKeyRaw = null;
let _cachedSearchKeyBuf = null;

function getEncryptionKey() {
  const raw = process.env.PII_ENCRYPTION_KEY;
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (/^[0-9a-f]{64}$/i.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }
  const b64 = Buffer.from(trimmed, "base64");
  if (b64.length === 32) return b64;
  return null;
}

function isPiiEncryptionEnabled() {
  return getEncryptionKey() !== null;
}

function isEncrypted(value) {
  return typeof value === "string" && value.startsWith(PREFIX);
}

/**
 * Encrypts a PII string using AES-256-GCM (`enc:v1:<ivHex>:<tagHex>:<cipherHex>`).
 * Fails fast in production if PII_ENCRYPTION_KEY is missing/malformed;
 * returns plaintext unchanged in non-production environments.
 */
function encryptPii(plaintext) {
  if (plaintext === null || plaintext === undefined) return plaintext;
  const value = String(plaintext);
  if (!value) return value;
  if (value.startsWith(PREFIX)) return value;

  const key = getEncryptionKey();
  if (!key) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "PII_ENCRYPTION_KEY is required in production (64-char hex or 32-byte base64)",
      );
    }
    return value;
  }

  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts a `enc:v1:...` ciphertext back to UTF-8. Legacy plaintext passes through safely.
 * Throws if ciphertext/auth tag has been tampered with.
 */
function decryptPii(stored) {
  if (stored === null || stored === undefined) return stored;
  const value = String(stored);
  if (!value.startsWith(PREFIX)) return value;

  const key = getEncryptionKey();
  if (!key) {
    throw new Error("PII_ENCRYPTION_KEY is required to decrypt PII records");
  }

  const parts = value.slice(PREFIX.length).split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted PII payload");
  }
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex"),
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Deterministic keyed HMAC-SHA256 blind index for exact equality lookup
 * without decrypting rows. Returns null if PII_ENCRYPTION_KEY is not set.
 */
function blindIndex(value) {
  const key = getEncryptionKey();
  if (!key || value === null || value === undefined) return null;
  const normalized = String(value).trim();
  if (!normalized) return null;
  return crypto
    .createHmac("sha256", key)
    .update(`blind-index:${normalized}`)
    .digest("hex");
}

function getSearchIndexKey() {
  const raw = process.env.PII_ENCRYPTION_KEY;
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (_cachedSearchKeyRaw === trimmed && _cachedSearchKeyBuf) {
    return _cachedSearchKeyBuf;
  }
  const key = getEncryptionKey();
  if (!key) return null;
  const derived = crypto
    .createHmac("sha256", key)
    .update("pii-search-subkey:v1")
    .digest();
  _cachedSearchKeyRaw = trimmed;
  _cachedSearchKeyBuf = derived;
  return derived;
}

/**
 * Truncated 16-bit keyed HMAC blind index (CipherSweet-style) for n-gram
 * candidate pre-filtering without exposing plaintext or weakening AES-GCM.
 */
function searchTokenHash(kind, token) {
  const key = getSearchIndexKey();
  if (!key || token === null || token === undefined) return null;
  const normalized = String(token).normalize("NFC").toLowerCase();
  if (!normalized) return null;
  const digest = crypto
    .createHmac("sha256", key)
    .update(`${kind}:${normalized}`)
    .digest();
  return digest.readUInt16BE(0);
}

function extractNgrams(text, size = 3) {
  if (text === null || text === undefined) return [];
  const normalized = String(text).normalize("NFC").toLowerCase();
  const chars = Array.from(normalized);
  if (chars.length < size) return [];
  const out = [];
  for (let i = 0; i <= chars.length - size; i++) {
    out.push(chars.slice(i, i + size).join(""));
  }
  return out;
}

function resolvePlainField(val) {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (!str) return "";
  return isEncrypted(str) ? decryptPii(str) : str;
}

/**
 * Extracts deduplicated 16-bit HMAC n-gram token hashes for an order row.
 * Includes both text ("t") 3-grams and digit-only phone ("p") 3-grams.
 */
function extractOrderSearchTokens(orderFields = {}) {
  const key = getSearchIndexKey();
  if (!key) return [];
  const tokenSet = new Set();

  const addNgrams = (kind, value) => {
    if (!value) return;
    for (const gram of extractNgrams(value, 3)) {
      const hash = searchTokenHash(kind, gram);
      if (hash !== null) tokenSet.add(hash);
    }
  };

  addNgrams("t", resolvePlainField(orderFields.orderNumber));
  addNgrams("t", resolvePlainField(orderFields.customerName));
  addNgrams("t", resolvePlainField(orderFields.deliveryDistrict));

  const plainPhone = resolvePlainField(orderFields.phone);
  addNgrams("t", plainPhone);

  const phoneDigits = plainPhone.replace(/\D/g, "");
  addNgrams("p", phoneDigits);
  const normalizedPhone = normalizeArmenianPhone(plainPhone);
  if (normalizedPhone) {
    addNgrams("p", normalizedPhone);
    if (/^0\d{8}$/.test(normalizedPhone)) {
      addNgrams("p", `374${normalizedPhone.slice(1)}`);
    }
  }

  addNgrams("t", resolvePlainField(orderFields.address));
  addNgrams("t", resolvePlainField(orderFields.locationResolvedAddress));

  return Array.from(tokenSet);
}

function selectEvenlySpaced(items, maxItems) {
  if (items.length <= maxItems) return items;
  if (maxItems <= 1) return [items[0]];
  const picked = [];
  const lastIdx = items.length - 1;
  for (let i = 0; i < maxItems; i++) {
    picked.push(items[Math.round((i * lastIdx) / (maxItems - 1))]);
  }
  return picked;
}

/**
 * Extracts bounded text and phone 16-bit HMAC n-gram token hashes for a query.
 * Selecting a subset of query 3-grams preserves zero false negatives.
 */
function extractQuerySearchTokens(q, maxTokensPerKind = 6) {
  const key = getSearchIndexKey();
  if (!key || !q || typeof q !== "string") {
    return { textTokenHashes: [], phoneTokenHashes: [] };
  }
  const safeMax = Math.max(1, Math.min(12, Math.floor(Number(maxTokensPerKind) || 6)));
  const trimmed = q.trim();
  const textSet = new Set();
  for (const gram of extractNgrams(trimmed, 3)) {
    const hash = searchTokenHash("t", gram);
    if (hash !== null) textSet.add(hash);
  }

  const phoneSet = new Set();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length >= 3) {
    for (const gram of extractNgrams(digits, 3)) {
      const hash = searchTokenHash("p", gram);
      if (hash !== null) phoneSet.add(hash);
    }
  }

  return {
    textTokenHashes: selectEvenlySpaced(Array.from(textSet), safeMax),
    phoneTokenHashes: selectEvenlySpaced(Array.from(phoneSet), safeMax),
  };
}

module.exports = {
  isPiiEncryptionEnabled,
  isConfigured: isPiiEncryptionEnabled,
  isEncrypted,
  encryptPii,
  decryptPii,
  encrypt: encryptPii,
  decrypt: decryptPii,
  blindIndex,
  searchTokenHash,
  extractNgrams,
  extractOrderSearchTokens,
  extractQuerySearchTokens,
};
