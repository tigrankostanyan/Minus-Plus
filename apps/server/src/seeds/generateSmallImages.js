"use strict";

const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const IMAGES_ROOT = path.join(__dirname, "../../public/images");

async function processVariantDir({ srcDir, dstDir, width, quality, force = false }) {
  if (!fs.existsSync(srcDir)) return { generated: 0, skipped: 0 };
  fs.mkdirSync(dstDir, { recursive: true });
  const files = fs
    .readdirSync(srcDir)
    .filter((name) => /\.(webp|png|jpe?g)$/i.test(name));

  let generated = 0;
  let skipped = 0;
  for (const file of files) {
    const src = path.join(srcDir, file);
    const dst = path.join(dstDir, file);
    if (!force && fs.existsSync(dst)) {
      skipped++;
      continue;
    }
    await sharp(src)
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality, effort: 6 })
      .toFile(dst);
    generated++;
  }
  return { generated, skipped };
}

async function generateSmallImages({ force = false } = {}) {
  const prodSmall = await processVariantDir({
    srcDir: path.join(IMAGES_ROOT, "products/large"),
    dstDir: path.join(IMAGES_ROOT, "products/small"),
    width: 400,
    quality: 70,
    force,
  });
  const prodThumb = await processVariantDir({
    srcDir: path.join(IMAGES_ROOT, "products/large"),
    dstDir: path.join(IMAGES_ROOT, "products/thumb"),
    width: 160,
    quality: 66,
    force,
  });
  const heroSmall = await processVariantDir({
    srcDir: path.join(IMAGES_ROOT, "hero_slides/large"),
    dstDir: path.join(IMAGES_ROOT, "hero_slides/small"),
    width: 640,
    quality: 74,
    force,
  });
  const dealsSmall = await processVariantDir({
    srcDir: path.join(IMAGES_ROOT, "deals/large"),
    dstDir: path.join(IMAGES_ROOT, "deals/small"),
    width: 480,
    quality: 72,
    force,
  });
  const promoSmall = await processVariantDir({
    srcDir: path.join(IMAGES_ROOT, "promo_banners/large"),
    dstDir: path.join(IMAGES_ROOT, "promo_banners/small"),
    width: 480,
    quality: 72,
    force,
  });
  return { prodSmall, prodThumb, heroSmall, dealsSmall, promoSmall };
}

if (require.main === module) {
  const force = process.argv.includes("--force");
  generateSmallImages({ force })
    .then(({ prodSmall, prodThumb, heroSmall, dealsSmall, promoSmall }) => {
      console.log(
        `Thumbnails ready -> products/small: +${prodSmall.generated}, products/thumb: +${prodThumb.generated}, hero_slides/small: +${heroSmall.generated}, deals/small: +${dealsSmall.generated}, promo_banners/small: +${promoSmall.generated}`,
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("Thumbnail generation failed:", err);
      process.exit(1);
    });
}

module.exports = { generateSmallImages };
