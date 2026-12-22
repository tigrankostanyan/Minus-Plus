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

function attachPublicSecurityConfig(plain) {
  const turnstile = getTurnstileConfig();
  return {
    ...plain,
    turnstileEnabled: turnstile.enabled,
    turnstileSiteKey: turnstile.siteKey,
  };
}

exports.getSiteSettings = catchAsync(async (req, res) => {
  const cached = await cache.get(CACHE_KEY);
  if (cached) {
    return res.status(200).json({
      status: "success",
      fromCache: true,
      time: `${Date.now() - req.time} ms`,
      data: attachPublicSecurityConfig(cached),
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
    data: attachPublicSecurityConfig(plain),
  });
});

exports.updateSiteSettings = catchAsync(async (req, res) => {
  const result = await runInTransaction(async (t) => {
    const setting = await loadSiteSetting(t);
    const payload = {};

    if (req.files?.logo_img) {
      const image = await new Files(setting, req.files.logo_img, { transaction: t }).replace(
        "logo_img",
      );
      throwIfUploadFailed(image, "Լոգո վերբեռնելու սխալ");
      await setting.createFile(
        { ...image.table, row_id: setting.id },
        { transaction: t },
      );
      // An uploaded file takes precedence over a pasted URL.
      payload.logo_url = null;
    } else if (typeof req.body?.logo_url === "string") {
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
  res.status(200).json({ status: "success", data: result });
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
