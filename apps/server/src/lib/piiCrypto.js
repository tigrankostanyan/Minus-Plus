"use strict";

const crypto = require("crypto");

const PREFIX = "enc:v1:";
const IV_BYTES = 12;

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

module.exports = {
  isPiiEncryptionEnabled,
  isConfigured: isPiiEncryptionEnabled,
  isEncrypted,
  encryptPii,
  decryptPii,
  encrypt: encryptPii,
  decrypt: decryptPii,
  blindIndex,
};
