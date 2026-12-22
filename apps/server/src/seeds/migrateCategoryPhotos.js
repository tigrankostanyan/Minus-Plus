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
const { CATEGORIES_ALL_KEY } = require("../constants/cache");

const PUBLIC_IMAGES_DIR = path.join(__dirname, "../../public/images");
const SOURCE_DIR = path.join(__dirname, "../../../web/public/category-photos");

const EXT_PRIORITY = [".jpg", ".jpeg", ".webp", ".png"];

function findPhotoForSlug(slug) {
  if (!fs.existsSync(SOURCE_DIR)) return null;
  for (const ext of EXT_PRIORITY) {
    const candidate = path.join(SOURCE_DIR, `${slug}${ext}`);
    if (fs.existsSync(candidate)) {
      return { filePath: candidate, filename: `${slug}${ext}` };
    }
  }
  return null;
}

async function saveCategoryImage(catId, filePath, originalFilename) {
  const { File } = DB.models;
  const rawBuffer = fs.readFileSync(filePath);
  const metadata = await sharp(rawBuffer).metadata();
  const targetFormat = ["jpeg", "png", "webp"].includes(metadata.format)
    ? metadata.format
    : "webp";
  const mimeType = `image/${targetFormat}`;

  const hashName = crypto
    .createHash("sha256")
    .update(`categories-${catId}-category_img-${Date.now()}-${Math.random()}`)
    .digest("hex");

  const dimensions = {
    large: [800, 800],
    small: [320, 320],
  };

  const sizes = {};
  for (const [sizeKey, [maxW, maxH]] of Object.entries(dimensions)) {
    const outDir = path.join(PUBLIC_IMAGES_DIR, "categories", sizeKey);
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, `${hashName}.${targetFormat}`);

    let pipeline = sharp(rawBuffer).resize(maxW, maxH, {
      fit: "inside",
      withoutEnlargement: true,
    });

    if (targetFormat === "jpeg") {
      pipeline = pipeline.jpeg({ quality: 86 });
    } else if (targetFormat === "png") {
      pipeline = pipeline.png({ compressionLevel: 8 });
    } else {
      pipeline = pipeline.webp({ quality: 84 });
    }

    const info = await pipeline.toFile(outPath);
    sizes[sizeKey] = {
      size: info.size,
      width: info.width,
      height: info.height,
    };
  }

  await File.create({
    table_name: "categories",
    row_id: catId,
    name_original: originalFilename,
    name_used: "category_img",
    name: hashName,
    ext: targetFormat,
    type: mimeType,
    sizes,
    sort: 0,
  });

  return `${hashName}.${targetFormat}`;
}

async function migrateCategoryPhotos() {
  const { Category } = DB.models;
  await DB.con.authenticate();

  const categories = await Category.findAll({
    include: [{ association: "files" }],
    order: [["id", "ASC"]],
  });

  let migrated = 0;
  let skipped = 0;

  for (const cat of categories) {
    const existingFiles = Array.isArray(cat.files) ? cat.files : [];
    const hasImage = existingFiles.some((f) => f.name_used === "category_img");
    if (hasImage) {
      skipped++;
      continue;
    }

    const match = findPhotoForSlug(cat.slug);
    if (!match) {
      console.log(`No static photo for category "${cat.slug}" (id=${cat.id}), skipping.`);
      continue;
    }

    const savedName = await saveCategoryImage(cat.id, match.filePath, match.filename);
    migrated++;
    console.log(`Migrated category "${cat.slug}" (id=${cat.id}) -> ${savedName}`);
  }

  await cache.del(CATEGORIES_ALL_KEY);
  console.log(`Done. Migrated: ${migrated}, already had image: ${skipped}`);
}

if (require.main === module) {
  migrateCategoryPhotos()
    .then(async () => {
      await DB.con.close();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Category photo migration failed:", err);
      await DB.con.close().catch(() => {});
      process.exit(1);
    });
}

module.exports = { migrateCategoryPhotos };
