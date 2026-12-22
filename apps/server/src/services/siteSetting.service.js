const DB = require("../models");
const cache = require("../utils/cache");
const AppError = require("../utils/appError");
const Files = require("../controllers/File");
const { runInTransaction } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");
const { getTurnstileConfig } = require("../lib/turnstile");
const {
  getNotificationConfig,
  invalidateNotificationConfigCache,
  normalizeBaseUrl,
  sendTestNotification,
  serializeConfigForStorage,
  toPublicAdminConfig,
} = require("../utils/notify");

const CACHE_KEY = "site-settings:data";
const CACHE_TTL = 60;

const SITE_IMAGE_SLOTS = {
  logo_img: { key: "logo", defaultUrl: "/images/logo/plus-minus-logo.webp" },
  delivery_van_img: { key: "deliveryVan", defaultUrl: "/images/site/delivery-van.webp" },
  delivery_promo_img: { key: "deliveryPromo", defaultUrl: "/images/site/delivery-promo.webp" },
  shop_banner_img: { key: "shopBanner", defaultUrl: "/images/site/shop-banner.webp" },
  shop_banner_mobile_img: { key: "shopBannerMobile", defaultUrl: "/images/site/shop-banner-mobile.webp" },
  og_image_img: { key: "ogDefault", defaultUrl: "/images/site/og-default.jpg" },
  favicon_img: { key: "favicon", defaultUrl: "/images/site/favicon.png" },
};

const ALLOWED_SITE_IMAGE_SLOTS = Object.keys(SITE_IMAGE_SLOTS);

function buildSiteImagesMap(plain) {
  const files = Array.isArray(plain?.files) ? plain.files : [];
  const siteImages = {};
  for (const [slot, meta] of Object.entries(SITE_IMAGE_SLOTS)) {
    const file = files.find((f) => f && f.name_used === slot && f.name && f.ext);
    if (file) {
      const cleanExt = String(file.ext).startsWith(".")
        ? String(file.ext).slice(1)
        : String(file.ext);
      siteImages[meta.key] = `/images/logo/${file.name}.${cleanExt}`;
    } else if (slot === "logo_img" && typeof plain?.logo_url === "string" && plain.logo_url.trim()) {
      siteImages[meta.key] = plain.logo_url.trim();
    } else {
      siteImages[meta.key] = meta.defaultUrl;
    }
  }
  return siteImages;
}

function enrichSiteSettings(plain) {
  const turnstile = getTurnstileConfig();
  return {
    ...plain,
    siteImages: buildSiteImagesMap(plain),
    turnstileEnabled: turnstile.enabled,
    turnstileSiteKey: turnstile.siteKey,
  };
}

async function loadSiteSetting(t, includeFiles = true) {
  let setting = await DB.models.SiteSetting.findOne({
    where: { id: 1 },
    include: includeFiles ? [{ association: "files" }] : undefined,
    transaction: t,
  });
  if (!setting) {
    setting = await DB.models.SiteSetting.create({ id: 1 }, { transaction: t });
    if (includeFiles) {
      await setting.reload({
        include: [{ association: "files" }],
        transaction: t,
      });
    }
  }
  return setting;
}

function resolveSecretField(clearFlag, incoming, fallback) {
  if (clearFlag === true) return "";
  if (typeof incoming === "string" && incoming.trim()) return incoming.trim();
  return fallback;
}

async function getSiteSettings() {
  const cached = await cache.get(CACHE_KEY);
  if (cached) {
    return { data: enrichSiteSettings(cached), fromCache: true };
  }
  const setting = await loadSiteSetting(null);
  const plain = setting.get({ plain: true });
  delete plain.notificationSettings;
  await cache.set(CACHE_KEY, plain, CACHE_TTL);
  return { data: enrichSiteSettings(plain), fromCache: false };
}

async function updateSiteSettings(body = {}, files = null) {
  const result = await runInTransaction(async (t) => {
    const setting = await loadSiteSetting(t);
    const payload = {};
    const uploadedFiles = files && typeof files === "object" ? files : {};

    for (const slot of ALLOWED_SITE_IMAGE_SLOTS) {
      if (!uploadedFiles[slot]) continue;
      const image = await new Files(setting, uploadedFiles[slot], { transaction: t }).replace(slot);
      throwIfUploadFailed(image, "Նկարը վերբեռնելու սխալ");
      await setting.createFile(
        { ...image.table, row_id: setting.id },
        { transaction: t },
      );
      if (slot === "logo_img") {
        // Uploaded logo file takes precedence over a pasted URL.
        payload.logo_url = null;
      }
    }

    if (!uploadedFiles.logo_img && typeof body?.logo_url === "string") {
      payload.logo_url = body.logo_url.trim() || null;
      if (payload.logo_url) {
        const existing = (setting.files || []).find((f) => f.name_used === "logo_img");
        if (existing) await existing.destroy({ transaction: t });
      }
    }

    await setting.update(payload, { transaction: t });
    await t.commit();
    await setting.reload({ include: [{ association: "files" }] });
    const plain = setting.get({ plain: true });
    delete plain.notificationSettings;
    return plain;
  });

  await cache.del(CACHE_KEY);
  return enrichSiteSettings(result);
}

async function deleteSiteLogo() {
  await runInTransaction(async (t) => {
    const setting = await loadSiteSetting(t);
    const image = (setting.files || []).find((f) => f.name_used === "logo_img");
    if (!image) throw new AppError("Լոգոն չի գտնվել", 404);
    await image.destroy({ transaction: t });
    await t.commit();
  });
  await cache.del(CACHE_KEY);
}

async function deleteSiteImage(rawNameUsed) {
  const nameUsed = String(rawNameUsed || "").trim();
  if (!ALLOWED_SITE_IMAGE_SLOTS.includes(nameUsed)) {
    throw new AppError("Անվավեր նկարի բաժին", 400);
  }
  await runInTransaction(async (t) => {
    const setting = await loadSiteSetting(t);
    const image = (setting.files || []).find((f) => f.name_used === nameUsed);
    if (!image) throw new AppError("Նկարը չի գտնվել", 404);
    await image.destroy({ transaction: t });
    await t.commit();
  });
  await cache.del(CACHE_KEY);
}

async function getNotificationSettings() {
  const config = await getNotificationConfig(true);
  return toPublicAdminConfig(config);
}

async function updateNotificationSettings(body = {}) {
  const current = await getNotificationConfig(true);
  const tgIn = body.telegram || {};
  const waIn = body.whatsapp || {};

  const nextConfig = {
    adminBaseUrl:
      typeof body.adminBaseUrl === "string"
        ? normalizeBaseUrl(body.adminBaseUrl)
        : current.adminBaseUrl,
    telegram: {
      enabled:
        typeof tgIn.enabled === "boolean" ? tgIn.enabled : current.telegram.enabled,
      botToken: resolveSecretField(tgIn.clearBotToken, tgIn.botToken, current.telegram.botToken),
      chatId:
        typeof tgIn.chatId === "string" ? tgIn.chatId.trim() : current.telegram.chatId,
    },
    whatsapp: {
      enabled:
        typeof waIn.enabled === "boolean" ? waIn.enabled : current.whatsapp.enabled,
      provider:
        waIn.provider === "meta" || waIn.provider === "callmebot"
          ? waIn.provider
          : current.whatsapp.provider,
      callmebotPhone:
        typeof waIn.callmebotPhone === "string"
          ? waIn.callmebotPhone.trim()
          : current.whatsapp.callmebotPhone,
      callmebotApiKey: resolveSecretField(
        waIn.clearCallmebotApiKey,
        waIn.callmebotApiKey,
        current.whatsapp.callmebotApiKey,
      ),
      phoneNumberId:
        typeof waIn.phoneNumberId === "string"
          ? waIn.phoneNumberId.trim()
          : current.whatsapp.phoneNumberId,
      accessToken: resolveSecretField(
        waIn.clearAccessToken,
        waIn.accessToken,
        current.whatsapp.accessToken,
      ),
      recipientPhone:
        typeof waIn.recipientPhone === "string"
          ? waIn.recipientPhone.trim()
          : current.whatsapp.recipientPhone,
    },
  };

  await runInTransaction(async (t) => {
    const setting = await loadSiteSetting(t, false);
    await setting.update(
      { notificationSettings: serializeConfigForStorage(nextConfig) },
      { transaction: t },
    );
    await t.commit();
  });

  invalidateNotificationConfigCache();
  return toPublicAdminConfig(nextConfig);
}

async function testNotificationChannel(rawChannel) {
  const channel = String(rawChannel || "").trim().toLowerCase();
  if (channel !== "telegram" && channel !== "whatsapp") {
    throw new AppError("Ընտրեք telegram կամ whatsapp ալիքը", 400);
  }
  try {
    const data = await sendTestNotification(channel);
    const message =
      channel === "telegram"
        ? "Թեստային հաղորդագրությունը հաջողությամբ ուղարկվեց Telegram-ին։"
        : "Թեստային հաղորդագրությունը հաջողությամբ ուղարկվեց WhatsApp-ին։";
    return { data, message };
  } catch (err) {
    throw new AppError(err.message || "Չհաջողվեց ուղարկել թեստային հաղորդագրությունը", 400);
  }
}

module.exports = {
  getSiteSettings,
  updateSiteSettings,
  deleteSiteLogo,
  deleteSiteImage,
  getNotificationSettings,
  updateNotificationSettings,
  testNotificationChannel,
};
