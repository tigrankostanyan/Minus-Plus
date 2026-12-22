"use strict";

const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { PUBLIC_IMAGES_DIR, PUBLIC_FILES_DIR } = require("./fileRules");

const MAX_INPUT_PIXELS = 40_000_000;
const IMAGE_SIZES = ["thumb", "small", "large"];

async function readImageMetadata(buffer) {
  const { format, width, height } = await sharp(buffer, {
    limitInputPixels: MAX_INPUT_PIXELS,
  }).metadata();
  return { format, width, height };
}

function addWatermark(image) {
  if (image.options.width >= 600 && image.options.height >= 600) {
    const watermarkPath = path.join(PUBLIC_IMAGES_DIR, "watermark_xl.png");
    const offsetX = image.options.width - 161 - 15;
    const offsetY = image.options.height - 161 - 15;
    image.composite([{ input: watermarkPath, left: offsetX, top: offsetY }]);
  }
}

async function saveImageVariant({
  fileBuffer,
  watermark,
  table,
  message,
  width,
  height,
  dimensions,
  size,
  keepOriginal = false,
  forcedFormat = null,
}) {
  let image = sharp(fileBuffer, { limitInputPixels: MAX_INPUT_PIXELS });
  const targetFormat =
    forcedFormat ||
    (["jpeg", "png", "webp"].includes(table.ext) ? table.ext : "webp");
  const quality =
    targetFormat === "png"
      ? 90
      : size === "thumb"
        ? 66
        : size === "small"
          ? 72
          : 82;
  const pathStart = size
    ? path.join(PUBLIC_IMAGES_DIR, table.table_name, size)
    : path.join(PUBLIC_IMAGES_DIR, table.table_name);
  if (!forcedFormat) {
    table.ext = targetFormat;
  }
  const fullPath = path.join(pathStart, `${table.name}.${table.ext}`);
  if (!fs.existsSync(pathStart)) {
    fs.mkdirSync(pathStart, { recursive: true });
  }
  if (width && height && dimensions) {
    image = image.resize(dimensions[size][0], dimensions[size][1], {
      fit: "inside",
      withoutEnlargement: true,
    });
  } else if (!keepOriginal) {
    image = image.resize(800, 800, {
      fit: "inside",
      withoutEnlargement: true,
    });
  }
  if (watermark) addWatermark(image);

  try {
    const imageNew = await image
      .toFormat(targetFormat, { quality })
      .toFile(fullPath);
    const meta = {
      size: imageNew.size,
      width: imageNew.width,
      height: imageNew.height,
    };
    if (width && height && dimensions) {
      table.sizes[size] = meta;
    } else {
      table.sizes = meta;
    }
    return { status: "success" };
  } catch (err) {
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    message.file = "Image not saved... ⚠️";
    message.err = err;
    return false;
  }
}

async function saveRawFile(file, table, message) {
  let pathStart = PUBLIC_FILES_DIR;
  const pathFile = `${table.name}${table.ext}`;
  if (table.name_used === "summernote") {
    pathStart = path.join(PUBLIC_FILES_DIR, "summernote");
  }
  if (!fs.existsSync(pathStart)) {
    fs.mkdirSync(pathStart, { recursive: true });
  }
  try {
    await file.mv(path.join(pathStart, pathFile));
    return { status: "success" };
  } catch (err) {
    message.file = "File not saved";
    message.err = err;
    return { status: "error", error: err };
  }
}

function deleteImageFiles(tableName, fileData) {
  try {
    if (!fileData || !fileData.name || !fileData.ext) {
      console.error("Invalid fileData provided");
      return false;
    }
    // Strip path separators and special characters to prevent path traversal.
    const safeName = fileData.name.replace(/[^a-zA-Z0-9_-]/g, "");
    const safeExt = fileData.ext.replace(/[^a-zA-Z0-9.]/g, "");
    const dotExt = safeExt.startsWith(".") ? safeExt : `.${safeExt}`;
    // Rules without `dimensions` (e.g. logo) store files at the table root.
    const baseNoSize = path.join(PUBLIC_IMAGES_DIR, tableName);
    const rootPath = path.join(baseNoSize, `${safeName}${dotExt}`);
    const hasSizeVariants = IMAGE_SIZES.some((size) =>
      fs.existsSync(path.join(baseNoSize, size, `${safeName}${dotExt}`)),
    );
    if (hasSizeVariants) {
      for (const size of IMAGE_SIZES) {
        const filePath = path.join(
          PUBLIC_IMAGES_DIR,
          tableName,
          size,
          `${safeName}${dotExt}`,
        );
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
    } else if (fs.existsSync(rootPath)) {
      fs.unlinkSync(rootPath);
    }
    return true;
  } catch (err) {
    console.error("Error deleting image files:", err);
    return false;
  }
}

module.exports = {
  readImageMetadata,
  addWatermark,
  saveImageVariant,
  saveRawFile,
  deleteImageFiles,
};
