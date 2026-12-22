"use strict";

const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const PUBLIC_IMAGES_DIR = path.join(__dirname, "../../../public/images/products");
const LARGE_DIR = path.join(PUBLIC_IMAGES_DIR, "large");
const SMALL_DIR = path.join(PUBLIC_IMAGES_DIR, "small");
const THUMB_DIR = path.join(PUBLIC_IMAGES_DIR, "thumb");

async function downloadAndMakeVariants(key, url, fallbackFileName) {
  const fileName = `stress_${key}`;
  const largePath = path.join(LARGE_DIR, `${fileName}.webp`);
  const smallPath = path.join(SMALL_DIR, `${fileName}.webp`);
  const thumbPath = path.join(THUMB_DIR, `${fileName}.webp`);

  if (fs.existsSync(largePath) && fs.existsSync(smallPath) && fs.existsSync(thumbPath)) {
    const stat = fs.statSync(largePath);
    return { name: fileName, size: stat.size, cached: true };
  }

  let rawBuffer = null;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "PlusMinus-StressSeeder/1.0" },
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      rawBuffer = Buffer.from(await res.arrayBuffer());
    }
  } catch {
    // Fall back to a local WebP image if remote fetch fails.
  }

  if (!rawBuffer && fallbackFileName) {
    const fb = path.join(LARGE_DIR, fallbackFileName);
    if (fs.existsSync(fb)) {
      rawBuffer = fs.readFileSync(fb);
    }
  }

  if (!rawBuffer) {
    throw new Error(`Could not fetch image ${url} and no fallback available`);
  }

  const infoLarge = await sharp(rawBuffer)
    .rotate()
    .resize(800, 800, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(largePath);

  await sharp(largePath)
    .resize({ width: 400, withoutEnlargement: true })
    .webp({ quality: 70 })
    .toFile(smallPath);

  await sharp(largePath)
    .resize({ width: 160, withoutEnlargement: true })
    .webp({ quality: 66 })
    .toFile(thumbPath);

  return {
    name: fileName,
    size: infoLarge.size,
    width: infoLarge.width,
    height: infoLarge.height,
    cached: false,
  };
}

async function runPool(tasks, concurrency = 8) {
  const results = new Array(tasks.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < tasks.length) {
      const i = nextIdx++;
      results[i] = await tasks[i]();
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, tasks.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

async function prepareSubcategoryImages(tree, startedAt) {
  fs.mkdirSync(LARGE_DIR, { recursive: true });
  fs.mkdirSync(SMALL_DIR, { recursive: true });
  fs.mkdirSync(THUMB_DIR, { recursive: true });

  // Use an existing non-stress local WebP image as emergency fallback.
  const existingLocalFiles = fs
    .readdirSync(LARGE_DIR)
    .filter((f) => f.endsWith(".webp") && !f.startsWith("stress_"));
  const fallbackFile = existingLocalFiles[0] || null;

  const imageJobs = [];
  const subImageKeys = new Map();

  for (const cat of tree) {
    for (const sub of cat.subcategories) {
      const keys = [];
      for (let idx = 0; idx < sub.images.length; idx++) {
        const key = `${sub.slug.replace(/[^a-z0-9]/gi, "_")}_${idx + 1}`;
        keys.push(key);
        const url = sub.images[idx];
        imageJobs.push(async () => {
          const meta = await downloadAndMakeVariants(key, url, fallbackFile);
          return { key, meta };
        });
      }
      subImageKeys.set(sub.slug, keys);
    }
  }

  console.log(
    `Preparing ${imageJobs.length} subcategory images (large + small + thumb WebP)...`,
  );
  const imageResults = await runPool(imageJobs, 8);
  const imageMetaMap = new Map();
  let downloadedCount = 0;
  for (const r of imageResults) {
    imageMetaMap.set(r.key, r.meta);
    if (!r.meta.cached) downloadedCount++;
  }
  console.log(
    `Images ready: ${imageResults.length} total (${downloadedCount} newly downloaded, ${imageResults.length - downloadedCount} cached) in ${Date.now() - startedAt} ms.`,
  );

  return { subImageKeys, imageMetaMap };
}

module.exports = {
  downloadAndMakeVariants,
  runPool,
  prepareSubcategoryImages,
};
