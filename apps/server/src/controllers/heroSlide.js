const DB = require("../models");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const cache = require("../utils/cache");
const Files = require("./File");
const { runInTransaction } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");
const { serializeFiles } = require("../utils/fileDto");
const { canUseAdminPrivilege } = require("./auth");
const { HERO_SLIDES_ALL_KEY, HERO_SLIDES_TTL } = require("../constants/cache");

const { HeroSlide, File } = DB.models;

function serializeSlide(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  const uploaded = Array.isArray(plain.files)
    ? plain.files.find((f) => f.name_used === "hero_slide_img")
    : null;
  const uploadedUrl = uploaded
    ? `/images/hero_slides/large/${uploaded.name}.${uploaded.ext}`
    : null;
  return {
    id: plain.code,
    dbId: plain.id,
    title: plain.title,
    subtitle: plain.subtitle,
    badge: plain.badge,
    bgColor: plain.bgColor,
    image: uploadedUrl || plain.image || "",
    category: plain.category || "",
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

exports.getHeroSlides = catchAsync(async (req, res) => {
  const includeInactive =
    req.query.includeInactive === "true" && canUseAdminPrivilege(req);
  if (!includeInactive) {
    const cached = await cache.get(HERO_SLIDES_ALL_KEY);
    if (cached) {
      return res.status(200).json({
        status: "success",
        fromCache: true,
        time: `${Date.now() - req.time} ms`,
        heroSlides: cached,
      });
    }
  }
  const rows = await HeroSlide.findAll({
    where: includeInactive ? {} : { isActive: true },
    include: [{ association: "files" }],
    order: [
      ["sortControl", "ASC"],
      ["id", "ASC"],
    ],
  });
  const heroSlides = rows.map(serializeSlide);
  if (!includeInactive) {
    await cache.set(HERO_SLIDES_ALL_KEY, heroSlides, HERO_SLIDES_TTL);
  }
  res.status(200).json({
    status: "success",
    fromCache: false,
    time: `${Date.now() - req.time} ms`,
    heroSlides,
  });
});

exports.createHeroSlide = catchAsync(async (req, res) => {
  const { code, title, subtitle, badge, bgColor, image, category } = req.body || {};
  if (!image && !req.files?.hero_slide_img) {
    throw new AppError("Սլայդի նկարը պարտադիր է", 400);
  }
  const generatedCode =
    code && String(code).trim()
      ? String(code).trim()
      : `slide-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`;
  const slide = await runInTransaction(async (t) => {
    const maxSort = await HeroSlide.max("sortControl");
    const created = await HeroSlide.create(
      {
        code: generatedCode,
        title: title ? String(title).trim() : "",
        subtitle: subtitle ? String(subtitle).trim() : "",
        badge: String(badge || "").trim(),
        bgColor: String(bgColor || "#EAE4DC").trim(),
        image: image ? String(image).trim() : null,
        category: category ? String(category).trim() : "",
        isActive: parseBool(req.body?.isActive) ?? true,
        sortControl: Number.isFinite(maxSort) ? maxSort + 1 : 1,
      },
      { transaction: t },
    );
    await created.reload({ include: [{ association: "files" }], transaction: t });
    if (req.files?.hero_slide_img) {
      const img = await new Files(created, req.files.hero_slide_img, { transaction: t }).replace("hero_slide_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await created.createFile({ ...img.table, row_id: created.id }, { transaction: t });
      await created.reload({ include: [{ association: "files" }], transaction: t });
    }
    await t.commit();
    return created;
  });
  await cache.del(HERO_SLIDES_ALL_KEY);
  res.status(201).json({ status: "success", heroSlide: serializeSlide(slide) });
});

exports.updateHeroSlide = catchAsync(async (req, res) => {
  const updated = await runInTransaction(async (t) => {
    const slide = await HeroSlide.findByPk(req.params.id, {
      include: [{ association: "files" }],
      transaction: t,
    });
    if (!slide) throw new AppError("Սլայդը չի գտնվել", 404);

    const payload = {};
    for (const key of ["code", "title", "subtitle", "badge", "bgColor", "image", "category"]) {
      if (typeof req.body?.[key] === "string") payload[key] = req.body[key].trim();
    }
    if (req.body?.image === null) payload.image = "";
    const parsedActive = parseBool(req.body?.isActive);
    if (parsedActive !== undefined) payload.isActive = parsedActive;

    const shouldClearUploadedImage =
      !req.files?.hero_slide_img &&
      (parseBool(req.body?.clearImage) === true ||
        (typeof req.body?.image === "string" && /^https?:\/\//i.test(req.body.image.trim())));
    if (shouldClearUploadedImage) {
      await File.destroy({
        where: { table_name: "hero_slides", row_id: slide.id, name_used: "hero_slide_img" },
        individualHooks: true,
        transaction: t,
      });
    }

    if (req.files?.hero_slide_img) {
      const img = await new Files(slide, req.files.hero_slide_img, { transaction: t }).replace("hero_slide_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await slide.createFile({ ...img.table, row_id: slide.id }, { transaction: t });
    }

    await slide.update(payload, { transaction: t });
    await t.commit();
    await slide.reload({ include: [{ association: "files" }] });
    return slide;
  });

  await cache.del(HERO_SLIDES_ALL_KEY);
  res.status(200).json({ status: "success", heroSlide: serializeSlide(updated) });
});

exports.deleteHeroSlide = catchAsync(async (req, res) => {
  const slide = await HeroSlide.findByPk(req.params.id);
  if (!slide) throw new AppError("Սլայդը չի գտնվել", 404);
  await runInTransaction(async (t) => {
    await File.destroy({
      where: { table_name: "hero_slides", row_id: slide.id },
      individualHooks: true,
      transaction: t,
    });
    await slide.destroy({ transaction: t });
    await t.commit();
  });
  await cache.del(HERO_SLIDES_ALL_KEY);
  res.status(200).json({ status: "success" });
});
