"use strict";

const { decryptPii, encryptPii } = require("../../lib/piiCrypto");
const DB = require("../../models");

const CONFIG_CACHE_TTL_MS = 15_000;
let cachedConfig = null;
let cachedConfigAt = 0;

function invalidateNotificationConfigCache() {
  cachedConfig = null;
  cachedConfigAt = 0;
}

function safeDecrypt(value) {
  if (!value || typeof value !== "string") return "";
  try {
    return decryptPii(value);
  } catch {
    return "";
  }
}

function normalizeBaseUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return "";
  }
}

function defaultNotificationConfig() {
  return {
    adminBaseUrl: normalizeBaseUrl(process.env.FRONTEND_URL || process.env.CLIENT_URL || ""),
    telegram: {
      enabled: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
      botToken: process.env.TELEGRAM_BOT_TOKEN || "",
      chatId: process.env.TELEGRAM_CHAT_ID || "",
    },
    whatsapp: {
      enabled: false,
      provider: "callmebot",
      callmebotPhone: "",
      callmebotApiKey: "",
      phoneNumberId: "",
      accessToken: "",
      recipientPhone: "",
    },
  };
}

function parseStoredConfig(rawText) {
  const defaults = defaultNotificationConfig();
  if (!rawText || typeof rawText !== "string") return defaults;
  try {
    const parsed = JSON.parse(rawText);
    const tg = parsed?.telegram || {};
    const wa = parsed?.whatsapp || {};

    const storedBotToken = safeDecrypt(tg.botToken);
    const storedChatId = typeof tg.chatId === "string" ? tg.chatId.trim() : "";

    return {
      adminBaseUrl: normalizeBaseUrl(parsed?.adminBaseUrl) || defaults.adminBaseUrl,
      telegram: {
        enabled:
          typeof tg.enabled === "boolean"
            ? tg.enabled
            : Boolean(storedBotToken && storedChatId),
        botToken: storedBotToken || defaults.telegram.botToken,
        chatId: storedChatId || defaults.telegram.chatId,
      },
      whatsapp: {
        enabled: Boolean(wa.enabled),
        provider: wa.provider === "meta" ? "meta" : "callmebot",
        callmebotPhone: typeof wa.callmebotPhone === "string" ? wa.callmebotPhone.trim() : "",
        callmebotApiKey: safeDecrypt(wa.callmebotApiKey),
        phoneNumberId: typeof wa.phoneNumberId === "string" ? wa.phoneNumberId.trim() : "",
        accessToken: safeDecrypt(wa.accessToken),
        recipientPhone: typeof wa.recipientPhone === "string" ? wa.recipientPhone.trim() : "",
      },
    };
  } catch {
    return defaults;
  }
}

function serializeConfigForStorage(config) {
  return JSON.stringify({
    adminBaseUrl: normalizeBaseUrl(config.adminBaseUrl),
    telegram: {
      enabled: Boolean(config.telegram?.enabled),
      botToken: config.telegram?.botToken ? encryptPii(config.telegram.botToken.trim()) : "",
      chatId: (config.telegram?.chatId || "").trim(),
    },
    whatsapp: {
      enabled: Boolean(config.whatsapp?.enabled),
      provider: config.whatsapp?.provider === "meta" ? "meta" : "callmebot",
      callmebotPhone: (config.whatsapp?.callmebotPhone || "").trim(),
      callmebotApiKey: config.whatsapp?.callmebotApiKey
        ? encryptPii(config.whatsapp.callmebotApiKey.trim())
        : "",
      phoneNumberId: (config.whatsapp?.phoneNumberId || "").trim(),
      accessToken: config.whatsapp?.accessToken
        ? encryptPii(config.whatsapp.accessToken.trim())
        : "",
      recipientPhone: (config.whatsapp?.recipientPhone || "").trim(),
    },
  });
}

function maskSecret(secret) {
  if (!secret || typeof secret !== "string") return "";
  const trimmed = secret.trim();
  if (trimmed.length <= 6) return "••••••";
  return `${trimmed.slice(0, 3)}••••${trimmed.slice(-3)}`;
}

function toPublicAdminConfig(config) {
  return {
    adminBaseUrl: config.adminBaseUrl || "",
    telegram: {
      enabled: Boolean(config.telegram.enabled),
      botTokenConfigured: Boolean(config.telegram.botToken),
      botTokenMask: maskSecret(config.telegram.botToken),
      chatId: config.telegram.chatId || "",
    },
    whatsapp: {
      enabled: Boolean(config.whatsapp.enabled),
      provider: config.whatsapp.provider === "meta" ? "meta" : "callmebot",
      callmebotPhone: config.whatsapp.callmebotPhone || "",
      callmebotApiKeyConfigured: Boolean(config.whatsapp.callmebotApiKey),
      callmebotApiKeyMask: maskSecret(config.whatsapp.callmebotApiKey),
      phoneNumberId: config.whatsapp.phoneNumberId || "",
      accessTokenConfigured: Boolean(config.whatsapp.accessToken),
      accessTokenMask: maskSecret(config.whatsapp.accessToken),
      recipientPhone: config.whatsapp.recipientPhone || "",
    },
  };
}

async function getNotificationConfig(forceFresh = false) {
  if (!forceFresh && cachedConfig && Date.now() - cachedConfigAt < CONFIG_CACHE_TTL_MS) {
    return cachedConfig;
  }
  try {
    const setting = await DB.models.SiteSetting.findOne({
      where: { id: 1 },
      attributes: ["id", "notificationSettings"],
    });
    cachedConfig = parseStoredConfig(setting?.notificationSettings);
    cachedConfigAt = Date.now();
    return cachedConfig;
  } catch (err) {
    console.error("[notify] Failed to load notification settings:", err.message);
    return defaultNotificationConfig();
  }
}

function buildAdminOrderUrl(orderNumber, adminBaseUrl) {
  const origin =
    normalizeBaseUrl(adminBaseUrl) ||
    normalizeBaseUrl(process.env.FRONTEND_URL || process.env.CLIENT_URL || "");
  if (!origin) return "";
  if (!orderNumber) return `${origin}/admin/orders`;
  return `${origin}/admin/orders?order=${encodeURIComponent(String(orderNumber))}`;
}

module.exports = {
  invalidateNotificationConfigCache,
  normalizeBaseUrl,
  parseStoredConfig,
  serializeConfigForStorage,
  toPublicAdminConfig,
  getNotificationConfig,
  buildAdminOrderUrl,
};
