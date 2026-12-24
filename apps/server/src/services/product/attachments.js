const cache = require("../../utils/cache");
const { throwIfUploadFailed } = require("../../utils/upload");
const { deleteImageFiles } = require("../file/fileStorage.service");
const Files = require("../../controllers/File");
const DB = require("../../models");
const { Deal, File } = DB.models;
const { DEALS_ALL_KEY } = require("../../constants/cache");
const { parseBool } = require("./parsers");

function parseIdArray(raw, { allowNull = false, max = 50 } = {}) {
  if (raw === undefined || raw === null || raw === "") return [];
  let list = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list.slice(0, max).map((v) => {
    const n = Number(v);
    if (Number.isInteger(n) && n > 0) return n;
    return allowNull ? null : 0;
  });
}

async function deleteRequestedProductFiles(product, rawDeletedIds, transaction) {
  if (!File || typeof File.destroy !== "function") return;
  const ids = Array.from(new Set(parseIdArray(rawDeletedIds).filter((n) => n > 0)));
  if (ids.length === 0) return;
  await File.destroy({
    where: { id: ids, table_name: "products", row_id: product.id },
    individualHooks: true,
    transaction,
  });
}

async function attachUploadedProductFiles(product, reqFiles, transaction, body = null) {
  if (!reqFiles) return;
  await product.reload({ include: [{ association: "files" }], transaction });
  const writtenFiles = [];

  try {
    if (reqFiles.product_img) {
      const imgFile = Array.isArray(reqFiles.product_img)
        ? reqFiles.product_img[0]
        : reqFiles.product_img;
      if (imgFile) {
        const img = await new Files(product, imgFile, { transaction }).replace("product_img");
        throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
        if (img.table) writtenFiles.push({ table_name: img.table.table_name, name: img.table.name, ext: img.table.ext });
        await product.createFile(
          { ...img.table, row_id: product.id },
          { transaction },
        );
        await product.reload({ include: [{ association: "files" }], transaction });
      }
    }

    if (reqFiles.product_gallery) {
      const galleryFiles = Array.isArray(reqFiles.product_gallery)
        ? reqFiles.product_gallery
        : [reqFiles.product_gallery];
      const replaceIds = parseIdArray(body?.galleryReplaceIds, { allowNull: true, max: galleryFiles.length });
      const existingGallery = (product.files || []).filter(
        (f) => f.name_used === "product_gallery",
      );
      let nextSort =
        existingGallery.reduce((max, f) => Math.max(max, Number(f.sort) || 0), -1) + 1;

      for (let i = 0; i < galleryFiles.length; i++) {
        const gFile = galleryFiles[i];
        if (!gFile) continue;
        const replaceId = replaceIds[i] ?? null;
        const existingTarget =
          replaceId !== null
            ? (product.files || []).find(
                (f) => f.name_used === "product_gallery" && Number(f.id) === replaceId,
              )
            : null;

        let uploaded;
        let sortValue;
        if (existingTarget) {
          sortValue = Number(existingTarget.sort) || 0;
          uploaded = await new Files(product, gFile, { transaction }).replace("product_gallery", {
            targetFileId: replaceId,
          });
        } else {
          sortValue = nextSort++;
          uploaded = await new Files(product, gFile, { transaction }).add("product_gallery");
        }
        throwIfUploadFailed(uploaded, "Պատկերասրահի նկար վերբեռնելու սխալ");
        if (uploaded.table) {
          writtenFiles.push({
            table_name: uploaded.table.table_name,
            name: uploaded.table.name,
            ext: uploaded.table.ext,
          });
        }
        await product.createFile(
          { ...uploaded.table, row_id: product.id, sort: sortValue },
          { transaction },
        );
        await product.reload({ include: [{ association: "files" }], transaction });
      }
    }
  } catch (err) {
    // Clean up any files written to disk during this failed/rolling-back upload.
    for (const wf of writtenFiles) {
      deleteImageFiles(wf.table_name || "products", wf);
    }
    throw err;
  }
}

async function syncProductDeal(product, body, t) {
  const enabled = Boolean(parseBool(body.isDealOfTheDay));
  if (!enabled) {
    await Deal.update(
      { isActive: false },
      { where: { productId: product.id }, transaction: t },
    );
    await cache.del(DEALS_ALL_KEY);
    return;
  }

  await product.reload({ include: [{ association: "files" }], transaction: t });
  const imgFile = Array.isArray(product.files)
    ? product.files.find((f) => f.name_used === "product_img")
    : null;
  const resolvedImg = imgFile
    ? `/images/products/large/${imgFile.name}.${imgFile.ext}`
    : product.image || "";

  const rawHours = Number(body.dealEndsAtHours);
  const hours = Number.isFinite(rawHours) && rawHours >= 1 ? Math.min(720, Math.round(rawHours)) : 24;
  const endsAt = new Date(Date.now() + hours * 3600_000);
  const dealPrice = Number(product.price || 0);
  const dealOldPrice =
    product.oldPrice && Number(product.oldPrice) > dealPrice
      ? Number(product.oldPrice)
      : dealPrice;

  const existing = await Deal.findOne({
    where: { productId: product.id },
    transaction: t,
  });

  if (existing) {
    await existing.update(
      {
        name: product.name,
        producer: product.producer || "Plus-Minus",
        price: dealPrice,
        oldPrice: dealOldPrice,
        image: resolvedImg,
        endsAtOffsetHours: hours,
        endsAt,
        isActive: true,
      },
      { transaction: t },
    );
  } else {
    const maxSort = await Deal.max("sortControl", { transaction: t });
    await Deal.create(
      {
        code: `deal-${product.sku}`.slice(0, 64),
        productId: product.id,
        name: product.name,
        producer: product.producer || "Plus-Minus",
        price: dealPrice,
        oldPrice: dealOldPrice,
        image: resolvedImg,
        endsAtOffsetHours: hours,
        endsAt,
        isActive: true,
        sortControl: Number.isFinite(maxSort) ? maxSort + 1 : 1,
      },
      { transaction: t },
    );
  }
  await cache.del(DEALS_ALL_KEY);
}

module.exports = {
  deleteRequestedProductFiles,
  attachUploadedProductFiles,
  syncProductDeal,
};
