const DB = require("../models");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const cache = require("../utils/cache");
const Files = require("./File");
const { runInTransaction } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");
const { serializeFiles } = require("../utils/fileDto");
const { canUseAdminPrivilege } = require("./auth");
const {
  PROMO_BANNERS_ALL_KEY,
  PROMO_BANNERS_TTL,
} = require("../constants/cache");

const { PromoBanner, File } = DB.models;

function serializeBanner(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  return {
    id: plain.code,
    dbId: plain.id,
    title: plain.title,
    ctaLabel: plain.ctaLabel,
    category: plain.category,
    bgColor: plain.bgColor,
    image: plain.image || "",
    placement: plain.placement || "promo_row",
    files: serializeFiles(plain.files),
    isActive: Boolean(plain.isActive),
  };
}

function parseBool(val) {
  if (typeof val === "boolean") return val;
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return undefined;
}

exports.getPromoBanners = catchAsync(async (req, res) => {
  const includeInactive =
    req.query.includeInactive === "true" && canUseAdminPrivilege(req);
  if (!includeInactive) {
    const cached = await cache.get(PROMO_BANNERS_ALL_KEY);
    if (cached) {
      return res.status(200).json({
        status: "success",
        fromCache: true,
        time: `${Date.now() - req.time} ms`,
        promoBanners: cached,
      });
    }
  }
  const rows = await PromoBanner.findAll({
    where: includeInactive ? {} : { isActive: true },
    include: [{ association: "files" }],
    order: [
      ["sortControl", "ASC"],
      ["id", "ASC"],
    ],
  });
  const promoBanners = rows.map(serializeBanner);
  if (!includeInactive) {
    await cache.set(PROMO_BANNERS_ALL_KEY, promoBanners, PROMO_BANNERS_TTL);
  }
  res.status(200).json({
    status: "success",
    fromCache: false,
    time: `${Date.now() - req.time} ms`,
    promoBanners,
  });
});

exports.createPromoBanner = catchAsync(async (req, res) => {
  const { code, title, ctaLabel, category, bgColor, image, placement } = req.body || {};
  if (!category || (!image && !req.files?.promo_banner_img)) {
    throw new AppError("Կատեգորիան և նկարը պարտադիր են", 400);
  }
  const generatedCode =
    code && String(code).trim()
      ? String(code).trim()
      : `promo-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`;
  const validPlacement = placement === "hero_side" ? "hero_side" : "promo_row";
  const banner = await runInTransaction(async (t) => {
    const maxSort = await PromoBanner.max("sortControl");
    const created = await PromoBanner.create(
      {
        code: generatedCode,
        title: title ? String(title).trim() : "",
        ctaLabel: String(ctaLabel || "").trim(),
        category: String(category).trim(),
        bgColor: String(bgColor || "#F0ECE3").trim(),
        image: image ? String(image).trim() : "",
        placement: validPlacement,
        isActive: parseBool(req.body?.isActive) ?? true,
        sortControl: Number.isFinite(maxSort) ? maxSort + 1 : 1,
      },
      { transaction: t },
    );
    await created.reload({ include: [{ association: "files" }], transaction: t });
    if (req.files?.promo_banner_img) {
      const img = await new Files(created, req.files.promo_banner_img, { transaction: t }).replace("promo_banner_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await created.createFile({ ...img.table, row_id: created.id }, { transaction: t });
      await created.reload({ include: [{ association: "files" }], transaction: t });
    }
    await t.commit();
    return created;
  });
  await cache.del(PROMO_BANNERS_ALL_KEY);
  res.status(201).json({ status: "success", promoBanner: serializeBanner(banner) });
});

exports.updatePromoBanner = catchAsync(async (req, res) => {
  const updated = await runInTransaction(async (t) => {
    const banner = await PromoBanner.findByPk(req.params.id, {
      include: [{ association: "files" }],
      transaction: t,
    });
    if (!banner) throw new AppError("Պրոմո բանները չի գտնվել", 404);
    const payload = {};
    for (const key of ["code", "title", "ctaLabel", "category", "bgColor", "image", "placement"]) {
      if (typeof req.body?.[key] === "string") payload[key] = req.body[key].trim();
    }
    if (req.body?.image === null) payload.image = "";
    const parsedActive = parseBool(req.body?.isActive);
    if (parsedActive !== undefined) payload.isActive = parsedActive;
    const shouldClearUploadedImage =
      !req.files?.promo_banner_img &&
      (parseBool(req.body?.clearImage) === true ||
        (typeof req.body?.image === "string" && /^https?:\/\//i.test(req.body.image.trim())));
    if (shouldClearUploadedImage) {
      await File.destroy({
        where: { table_name: "promo_banners", row_id: banner.id, name_used: "promo_banner_img" },
        individualHooks: true,
        transaction: t,
      });
    }
    if (req.files?.promo_banner_img) {
      const img = await new Files(banner, req.files.promo_banner_img, { transaction: t }).replace("promo_banner_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await banner.createFile({ ...img.table, row_id: banner.id }, { transaction: t });
    }
    await banner.update(payload, { transaction: t });
    await t.commit();
    await banner.reload({ include: [{ association: "files" }] });
    return banner;
  });
  await cache.del(PROMO_BANNERS_ALL_KEY);
  res.status(200).json({ status: "success", promoBanner: serializeBanner(updated) });
});

exports.deletePromoBanner = catchAsync(async (req, res) => {
  const banner = await PromoBanner.findByPk(req.params.id);
  if (!banner) throw new AppError("Պրոմո բանները չի գտնվել", 404);
  await runInTransaction(async (t) => {
    await File.destroy({
      where: { table_name: "promo_banners", row_id: banner.id },
      individualHooks: true,
      transaction: t,
    });
    await banner.destroy({ transaction: t });
    await t.commit();
  });
  await cache.del(PROMO_BANNERS_ALL_KEY);
  res.status(200).json({ status: "success" });
});
