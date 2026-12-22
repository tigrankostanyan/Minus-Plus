const cache = require("../../utils/cache");
const { throwIfUploadFailed } = require("../../utils/upload");
const Files = require("../../controllers/File");
const DB = require("../../models");
const { Deal } = DB.models;
const { DEALS_ALL_KEY } = require("../../constants/cache");
const { parseBool } = require("./parsers");

async function attachUploadedProductFiles(product, reqFiles, transaction) {
  if (!reqFiles) return;
  await product.reload({ include: [{ association: "files" }], transaction });

  if (reqFiles.product_img) {
    const imgFile = Array.isArray(reqFiles.product_img)
      ? reqFiles.product_img[0]
      : reqFiles.product_img;
    if (imgFile) {
      const img = await new Files(product, imgFile, { transaction }).replace("product_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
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
    const baseSort = (product.files || []).filter(
      (f) => f.name_used === "product_gallery",
    ).length;
    for (let i = 0; i < galleryFiles.length; i++) {
      const gFile = galleryFiles[i];
      if (!gFile) continue;
      const uploaded = await new Files(product, gFile, { transaction }).add("product_gallery");
      throwIfUploadFailed(uploaded, "Պատկերասրահի նկար վերբեռնելու սխալ");
      await product.createFile(
        { ...uploaded.table, row_id: product.id, sort: baseSort + i },
        { transaction },
      );
      await product.reload({ include: [{ association: "files" }], transaction });
    }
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
  attachUploadedProductFiles,
  syncProductDeal,
};
