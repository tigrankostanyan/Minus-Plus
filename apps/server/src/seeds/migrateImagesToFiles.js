"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const dotenv = require("dotenv");
const sharp = require("sharp");

dotenv.config({
  path: path.join(__dirname, "../../.env"),
  override: true,
});

const DB = require("../models");
const cache = require("../utils/cache");
const {
  PRODUCTS_ALL_KEY,
  CATEGORIES_ALL_KEY,
  DEALS_ALL_KEY,
  PROMO_BANNERS_ALL_KEY,
  HERO_SLIDES_ALL_KEY,
} = require("../constants/cache");

const PUBLIC_IMAGES_DIR = path.join(__dirname, "../../public/images");
const bufferCache = new Map();

function isHttpUrl(val) {
  return typeof val === "string" && /^https?:\/\//i.test(val.trim());
}

async function fetchImageBuffer(url) {
  const cleanUrl = url.trim();
  if (bufferCache.has(cleanUrl)) return bufferCache.get(cleanUrl);
  const res = await fetch(cleanUrl, {
    headers: { "User-Agent": "PlusMinus-ImageMigrator/1.0" },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${cleanUrl}`);
  }
  const arrayBuf = await res.arrayBuffer();
  const buf = Buffer.from(arrayBuf);
  bufferCache.set(cleanUrl, buf);
  return buf;
}

async function downloadAndSaveImage({
  url,
  tableName,
  rowId,
  nameUsed,
  maxDims,
  sort = 0,
  originalName = "image.webp",
}) {
  const { File } = DB.models;
  const rawBuffer = await fetchImageBuffer(url);
  const name = crypto
    .createHash("sha256")
    .update(`${tableName}-${rowId}-${nameUsed}-${sort}-${Date.now()}-${Math.random()}`)
    .digest("hex");

  const outDir = path.join(PUBLIC_IMAGES_DIR, tableName, "large");
  fs.mkdirSync(outDir, { recursive: true });

  const outPath = path.join(outDir, `${name}.webp`);
  const info = await sharp(rawBuffer)
    .resize(maxDims[0], maxDims[1], { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(outPath);

  await File.create({
    table_name: tableName,
    row_id: rowId,
    name_original: originalName,
    name_used: nameUsed,
    name,
    ext: "webp",
    type: "image/webp",
    sizes: {
      large: {
        size: info.size,
        width: info.width,
        height: info.height,
      },
    },
    sort,
  });

  return `${name}.webp`;
}

async function migrateImagesToFiles() {
  const { Product, Deal, PromoBanner, HeroSlide, File } = DB.models;
  await DB.con.authenticate();

  let savedCount = 0;

  const products = await Product.findAll({ include: [{ association: "files" }] });
  for (const product of products) {
    const existingFiles = Array.isArray(product.files) ? product.files : [];
    const hasMain = existingFiles.some((f) => f.name_used === "product_img");
    const hasGallery = existingFiles.some((f) => f.name_used === "product_gallery");
    let changed = false;

    if (!hasMain && isHttpUrl(product.image)) {
      await downloadAndSaveImage({
        url: product.image,
        tableName: "products",
        rowId: product.id,
        nameUsed: "product_img",
        maxDims: [1080, 1080],
        sort: 0,
        originalName: `${product.slug}-main.webp`,
      });
      savedCount++;
      changed = true;
    }

    const galleryUrls = Array.isArray(product.gallery)
      ? product.gallery.filter(isHttpUrl)
      : [];
    if (!hasGallery && galleryUrls.length > 0) {
      for (let i = 0; i < galleryUrls.length; i++) {
        await downloadAndSaveImage({
          url: galleryUrls[i],
          tableName: "products",
          rowId: product.id,
          nameUsed: "product_gallery",
          maxDims: [1080, 1080],
          sort: i,
          originalName: `${product.slug}-gallery-${i + 1}.webp`,
        });
        savedCount++;
      }
      changed = true;
    }

    if (changed || isHttpUrl(product.image) || galleryUrls.length > 0) {
      await product.update({ image: null, gallery: [] });
    }
  }

  const deals = await Deal.findAll({ include: [{ association: "files" }] });
  for (const deal of deals) {
    const hasImg = (deal.files || []).some((f) => f.name_used === "deal_img");
    if (!hasImg && isHttpUrl(deal.image)) {
      await downloadAndSaveImage({
        url: deal.image,
        tableName: "deals",
        rowId: deal.id,
        nameUsed: "deal_img",
        maxDims: [1080, 1080],
        sort: 0,
        originalName: `${deal.code}.webp`,
      });
      savedCount++;
      await deal.update({ image: "" });
    } else if (hasImg && isHttpUrl(deal.image)) {
      await deal.update({ image: "" });
    }
  }

  const banners = await PromoBanner.findAll({ include: [{ association: "files" }] });
  for (const banner of banners) {
    const hasImg = (banner.files || []).some((f) => f.name_used === "promo_banner_img");
    if (!hasImg && isHttpUrl(banner.image)) {
      await downloadAndSaveImage({
        url: banner.image,
        tableName: "promo_banners",
        rowId: banner.id,
        nameUsed: "promo_banner_img",
        maxDims: [1080, 1080],
        sort: 0,
        originalName: `${banner.code}.webp`,
      });
      savedCount++;
      await banner.update({ image: "" });
    } else if (hasImg && isHttpUrl(banner.image)) {
      await banner.update({ image: "" });
    }
  }

  const slides = await HeroSlide.findAll({ include: [{ association: "files" }] });
  for (const slide of slides) {
    const hasImg = (slide.files || []).some((f) => f.name_used === "hero_slide_img");
    if (!hasImg && isHttpUrl(slide.image)) {
      await downloadAndSaveImage({
        url: slide.image,
        tableName: "hero_slides",
        rowId: slide.id,
        nameUsed: "hero_slide_img",
        maxDims: [1920, 1080],
        sort: 0,
        originalName: `${slide.code}.webp`,
      });
      savedCount++;
      await slide.update({ image: null });
    } else if (hasImg && isHttpUrl(slide.image)) {
      await slide.update({ image: null });
    }
  }

  await Promise.all([
    cache.del(PRODUCTS_ALL_KEY),
    cache.del(CATEGORIES_ALL_KEY),
    cache.del(DEALS_ALL_KEY),
    cache.del(PROMO_BANNERS_ALL_KEY),
    cache.del(HERO_SLIDES_ALL_KEY),
  ]);

  const totalFiles = await File.count();
  console.log(`Image migration completed ✔️ Saved ${savedCount} new files (total in DB files: ${totalFiles})`);
}

migrateImagesToFiles()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Image migration failed:", err);
    process.exit(1);
  });
