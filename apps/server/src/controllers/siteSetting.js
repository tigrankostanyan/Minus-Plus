const DB = require("../models");
const cache = require("../utils/cache");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const Files = require("./File");
const { runInTransaction } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");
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
  logo_img: {
    key: "logo",
    defaultUrl: "/images/logo/plus-minus-logo.webp",
  },
  delivery_van_img: {
    key: "deliveryVan",
    defaultUrl: "/images/site/delivery-van.webp",
  },
  delivery_promo_img: {
    key: "deliveryPromo",
    defaultUrl: "/images/site/delivery-promo.webp",
  },
  shop_banner_img: {
    key: "shopBanner",
    defaultUrl: "/images/site/shop-banner.webp",
  },
  shop_banner_mobile_img: {
    key: "shopBannerMobile",
    defaultUrl: "/images/site/shop-banner-mobile.webp",
  },
  og_image_img: {
    key: "ogDefault",
    defaultUrl: "/images/site/og-default.jpg",
  },
  favicon_img: {
    key: "favicon",
    defaultUrl: "/images/site/favicon.png",
  },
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

const { getTurnstileConfig } = require("../lib/turnstile");

exports.getSiteSettings = catchAsync(async (req, res) => {
  const cached = await cache.get(CACHE_KEY);
  if (cached) {
    return res.status(200).json({
      status: "success",
      fromCache: true,
      time: `${Date.now() - req.time} ms`,
      data: enrichSiteSettings(cached),
    });
  }
  const setting = await loadSiteSetting(null);
  const plain = setting.get({ plain: true });
  delete plain.notificationSettings;
  await cache.set(CACHE_KEY, plain, CACHE_TTL);
  res.status(200).json({
    status: "success",
    fromCache: false,
    time: `${Date.now() - req.time} ms`,
    data: enrichSiteSettings(plain),
  });
});

exports.updateSiteSettings = catchAsync(async (req, res) => {
  const result = await runInTransaction(async (t) => {
    const setting = await loadSiteSetting(t);
    const payload = {};
    const uploadedFiles = req.files && typeof req.files === "object" ? req.files : {};

    for (const slot of ALLOWED_SITE_IMAGE_SLOTS) {
      if (!uploadedFiles[slot]) continue;
      const image = await new Files(setting, uploadedFiles[slot], { transaction: t }).replace(slot);
      throwIfUploadFailed(image, "Նկարը վերբեռնելու սխալ");
      await setting.createFile(
        { ...image.table, row_id: setting.id },
        { transaction: t },
      );
      if (slot === "logo_img") {
        // An uploaded file takes precedence over a pasted URL.
        payload.logo_url = null;
      }
    }

    if (!uploadedFiles.logo_img && typeof req.body?.logo_url === "string") {
      payload.logo_url = req.body.logo_url.trim() || null;
      if (payload.logo_url) {
        const existing = (setting.files || []).find(
          (f) => f.name_used === "logo_img",
        );
        if (existing) await existing.destroy({ transaction: t });
      }
    }

    await setting.update(payload, { transaction: t });
    await t.commit();
    await setting.reload({
      include: [{ association: "files" }],
    });
    const plain = setting.get({ plain: true });
    delete plain.notificationSettings;
    return plain;
  });

  await cache.del(CACHE_KEY);
  res.status(200).json({ status: "success", data: enrichSiteSettings(result) });
});

exports.deleteSiteLogo = catchAsync(async (req, res) => {
  await runInTransaction(async (t) => {
    const setting = await loadSiteSetting(t);
    const image = (setting.files || []).find((f) => f.name_used === "logo_img");
    if (!image) throw new AppError("Լոգոն չի գտնվել", 404);
    await image.destroy({ transaction: t });
    await t.commit();
  });
  await cache.del(CACHE_KEY);
  res.status(204).json({ status: "success" });
});

exports.deleteSiteImage = catchAsync(async (req, res) => {
  const nameUsed = String(req.params?.nameUsed || "").trim();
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
  res.status(204).json({ status: "success" });
});

exports.getNotificationSettings = catchAsync(async (req, res) => {
  const config = await getNotificationConfig(true);
  res.status(200).json({
    status: "success",
    data: toPublicAdminConfig(config),
  });
});

exports.updateNotificationSettings = catchAsync(async (req, res) => {
  const current = await getNotificationConfig(true);
  const body = req.body || {};
  const tgIn = body.telegram || {};
  const waIn = body.whatsapp || {};

  const nextBotToken =
    tgIn.clearBotToken === true
      ? ""
      : typeof tgIn.botToken === "string" && tgIn.botToken.trim()
        ? tgIn.botToken.trim()
        : current.telegram.botToken;

  const nextCallmebotKey =
    waIn.clearCallmebotApiKey === true
      ? ""
      : typeof waIn.callmebotApiKey === "string" && waIn.callmebotApiKey.trim()
        ? waIn.callmebotApiKey.trim()
        : current.whatsapp.callmebotApiKey;

  const nextAccessToken =
    waIn.clearAccessToken === true
      ? ""
      : typeof waIn.accessToken === "string" && waIn.accessToken.trim()
        ? waIn.accessToken.trim()
        : current.whatsapp.accessToken;

  const nextConfig = {
    adminBaseUrl:
      typeof body.adminBaseUrl === "string"
        ? normalizeBaseUrl(body.adminBaseUrl)
        : current.adminBaseUrl,
    telegram: {
      enabled:
        typeof tgIn.enabled === "boolean" ? tgIn.enabled : current.telegram.enabled,
      botToken: nextBotToken,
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
      callmebotApiKey: nextCallmebotKey,
      phoneNumberId:
        typeof waIn.phoneNumberId === "string"
          ? waIn.phoneNumberId.trim()
          : current.whatsapp.phoneNumberId,
      accessToken: nextAccessToken,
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

  res.status(200).json({
    status: "success",
    data: toPublicAdminConfig(nextConfig),
  });
});

exports.testNotificationChannel = catchAsync(async (req, res) => {
  const channel = String(req.body?.channel || "").trim().toLowerCase();
  if (channel !== "telegram" && channel !== "whatsapp") {
    throw new AppError("Ընտրեք telegram կամ whatsapp ալիքը", 400);
  }
  try {
    const result = await sendTestNotification(channel);
    res.status(200).json({
      status: "success",
      data: result,
      message:
        channel === "telegram"
          ? "Թեստային հաղորդագրությունը հաջողությամբ ուղարկվեց Telegram-ին։"
          : "Թեստային հաղորդագրությունը հաջողությամբ ուղարկվեց WhatsApp-ին։",
    });
  } catch (err) {
    throw new AppError(err.message || "Չհաջողվեց ուղարկել թեստային հաղորդագրությունը", 400);
  }
});
