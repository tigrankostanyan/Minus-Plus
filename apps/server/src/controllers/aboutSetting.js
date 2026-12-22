const DB = require("../models");
const cache = require("../utils/cache");
const AppError = require("../utils/appError");
const catchAsync = require("../utils/catchAsync");
const Files = require("./File");
const { runInTransaction } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");

const CACHE_KEY = "about-settings:data";
const CACHE_TTL = 60;

async function loadAbout(t, includeFiles = true) {
  let about = await DB.models.AboutSetting.findOne({
    where: { id: 1 },
    include: includeFiles ? [{ association: "files" }] : undefined,
    transaction: t,
  });
  if (!about) {
    about = await DB.models.AboutSetting.create({ id: 1 }, { transaction: t });
    if (includeFiles) {
      await about.reload({
        include: [{ association: "files" }],
        transaction: t,
      });
    }
  }
  return about;
}

exports.getAboutSettings = catchAsync(async (req, res) => {
  const cached = await cache.get(CACHE_KEY);
  if (cached) {
    return res.status(200).json({
      status: "success",
      fromCache: true,
      time: `${Date.now() - req.time} ms`,
      data: cached,
    });
  }
  const about = await loadAbout(null);
  const plain = about.get({ plain: true });
  await cache.set(CACHE_KEY, plain, CACHE_TTL);
  res.status(200).json({
    status: "success",
    fromCache: false,
    time: `${Date.now() - req.time} ms`,
    data: plain,
  });
});

exports.updateAboutSettings = catchAsync(async (req, res) => {
  const result = await runInTransaction(async (t) => {
    const about = await loadAbout(t);
    const payload = {};
    if (typeof req.body?.title === "string") payload.title = req.body.title.trim();
    if (typeof req.body?.description === "string") {
      payload.description = req.body.description.trim();
    }
    if (req.body?.content !== undefined) {
      if (req.body.content === null) {
        payload.content = null;
      } else if (typeof req.body.content === "string") {
        try {
          payload.content = JSON.parse(req.body.content);
        } catch {
          throw new AppError("Մեր մասին բովանդակության սխալ ձևաչափ", 400);
        }
      } else if (typeof req.body.content === "object") {
        payload.content = req.body.content;
      }
    }

    if (req.files?.about_img) {
      const image = await new Files(about, req.files.about_img, { transaction: t }).replace(
        "about_img",
      );
      throwIfUploadFailed(image, "Նկար վերբեռնելու սխալ");
      await about.createFile(
        { ...image.table, row_id: about.id },
        { transaction: t },
      );
      // An uploaded file takes precedence over a pasted URL.
      payload.image_url = null;
    } else if (typeof req.body?.image_url === "string") {
      payload.image_url = req.body.image_url.trim() || null;
      if (payload.image_url) {
        const existing = (about.files || []).find(
          (f) => f.name_used === "about_img",
        );
        if (existing) await existing.destroy({ transaction: t });
      }
    }

    await about.update(payload, { transaction: t });
    await t.commit();
    await about.reload({
      include: [{ association: "files" }],
    });
    return about.get({ plain: true });
  });

  await cache.del(CACHE_KEY);
  res.status(200).json({ status: "success", data: result });
});

exports.deleteAboutImage = catchAsync(async (req, res) => {
  await runInTransaction(async (t) => {
    const about = await loadAbout(t);
    const image = (about.files || []).find((f) => f.name_used === "about_img");
    if (!image) throw new AppError("Նկարը չի գտնվել", 404);
    await image.destroy({ transaction: t });
    await t.commit();
  });
  await cache.del(CACHE_KEY);
  res.status(204).json({ status: "success" });
});
