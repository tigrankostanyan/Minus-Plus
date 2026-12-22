"use strict";

const DB = require("../../models");
const cache = require("../../utils/cache");
const {
  PRODUCTS_ALL_KEY,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
  CATEGORIES_ALL_KEY,
  DEALS_ALL_KEY,
  PROMO_BANNERS_ALL_KEY,
  HERO_SLIDES_ALL_KEY,
} = require("../../constants/cache");
const { STRESS_SKU_PREFIX, SUPERMARKET_TREE } = require("./constants");
const { prepareSubcategoryImages } = require("./imagePipeline");
const { buildProductPayloads } = require("./productGenerator");

async function invalidateCatalogCaches() {
  await Promise.all([
    cache.del(PRODUCTS_ALL_KEY),
    cache.del(PRODUCTS_HOME_KEY),
    cache.del(`${PRODUCTS_HOME_KEY}:card`),
    cache.del(CATEGORIES_ALL_KEY),
    cache.del(DEALS_ALL_KEY),
    cache.del(PROMO_BANNERS_ALL_KEY),
    cache.del(HERO_SLIDES_ALL_KEY),
    typeof cache.set === "function"
      ? cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400)
      : Promise.resolve(),
  ]).catch(() => {});
}

async function deleteStressProducts(Product, File, Op) {
  const stressProducts = await Product.scope("withDeleted").findAll({
    where: { sku: { [Op.like]: `${STRESS_SKU_PREFIX}%` } },
    attributes: ["id"],
  });
  const ids = stressProducts.map((p) => p.id);
  if (ids.length > 0) {
    // Delete File rows directly so shared stress_*.webp assets remain on disk.
    await File.destroy({
      where: { table_name: "products", row_id: { [Op.in]: ids } },
    });
    await Product.scope("withDeleted").destroy({
      where: { id: { [Op.in]: ids } },
      force: true,
    });
  }
  return ids.length;
}

async function cleanStressData() {
  const { Product, File } = DB.models;
  const { Op } = DB.Sequelize;
  await DB.con.authenticate();

  const removedCount = await deleteStressProducts(Product, File, Op);
  await invalidateCatalogCaches();

  console.log(
    `Cleaned ${removedCount} stress-test products and their file records.`,
  );
}

function parseCliArgs(argv = process.argv.slice(2)) {
  const targetArg = argv.find((arg) => arg.startsWith("--target="));
  const rawTarget = targetArg ? Number(targetArg.split("=")[1]) : 1500;
  const targetTotal =
    Number.isInteger(rawTarget) && rawTarget > 0 ? rawTarget : 1500;
  return {
    isClean: argv.includes("--clean"),
    reset: argv.includes("--reset"),
    targetTotal,
  };
}

async function upsertCategories(tree, Category, Subcategory) {
  const categoryMap = new Map();
  const subcategoryMap = new Map();

  for (let i = 0; i < tree.length; i++) {
    const c = tree[i];
    const [cat] = await Category.findOrCreate({
      where: { slug: c.slug },
      defaults: {
        slug: c.slug,
        name: c.name,
        shortName: c.shortName,
        bgClass: c.bgClass,
        iconName: c.iconName,
        accentColor: c.accentColor,
        sortControl: i + 1,
        isActive: true,
      },
    });
    categoryMap.set(c.slug, cat);

    for (let j = 0; j < c.subcategories.length; j++) {
      const s = c.subcategories[j];
      const [sub] = await Subcategory.findOrCreate({
        where: { slug: s.slug },
        defaults: {
          categoryId: cat.id,
          slug: s.slug,
          name: s.name,
          sortControl: j + 1,
        },
      });
      subcategoryMap.set(s.slug, sub);
    }
  }

  return { categoryMap, subcategoryMap };
}

async function bulkInsertProductsAndFiles(
  Product,
  File,
  productPayloads,
  productImageAssignments,
  imageMetaMap,
) {
  const BATCH_SIZE = 250;
  let insertedProducts = 0;
  let insertedFiles = 0;

  for (let start = 0; start < productPayloads.length; start += BATCH_SIZE) {
    const batch = productPayloads.slice(start, start + BATCH_SIZE);
    const createdRows = await Product.bulkCreate(batch, { returning: true });
    insertedProducts += createdRows.length;

    const fileRows = [];
    for (let k = 0; k < createdRows.length; k++) {
      const prod = createdRows[k];
      const assign = productImageAssignments[start + k];
      const primaryMeta = imageMetaMap.get(assign.primaryKey);
      const galleryMeta = imageMetaMap.get(assign.galleryKey);

      fileRows.push({
        table_name: "products",
        row_id: prod.id,
        name_original: `${assign.slug}-main.webp`,
        name_used: "product_img",
        name: primaryMeta.name,
        ext: "webp",
        type: "image/webp",
        sizes: {
          large: {
            size: primaryMeta.size || 25000,
            width: primaryMeta.width || 800,
            height: primaryMeta.height || 600,
          },
        },
        sort: 0,
      });

      if (galleryMeta) {
        fileRows.push({
          table_name: "products",
          row_id: prod.id,
          name_original: `${assign.slug}-gallery-1.webp`,
          name_used: "product_gallery",
          name: galleryMeta.name,
          ext: "webp",
          type: "image/webp",
          sizes: {
            large: {
              size: galleryMeta.size || 25000,
              width: galleryMeta.width || 800,
              height: galleryMeta.height || 600,
            },
          },
          sort: 0,
        });
      }
    }

    await File.bulkCreate(fileRows);
    insertedFiles += fileRows.length;
  }

  return { insertedProducts, insertedFiles };
}

async function seedStress1500(options = {}) {
  const targetTotal =
    Number.isInteger(options.targetTotal) && options.targetTotal > 0
      ? options.targetTotal
      : 1500;
  const reset = Boolean(options.reset);
  const t0 = Date.now();
  const { Category, Subcategory, Product, File } = DB.models;
  const { Op } = DB.Sequelize;

  await DB.con.authenticate();

  const { subImageKeys, imageMetaMap } = await prepareSubcategoryImages(
    SUPERMARKET_TREE,
    t0,
  );
  const { categoryMap, subcategoryMap } = await upsertCategories(
    SUPERMARKET_TREE,
    Category,
    Subcategory,
  );

  if (reset) {
    const removedCount = await deleteStressProducts(Product, File, Op);
    if (removedCount > 0) {
      console.log(`Removed ${removedCount} previous stress-test products (--reset).`);
    }
  }

  const existingCount = await Product.count();
  const toCreate = Math.max(0, targetTotal - existingCount);

  if (toCreate === 0) {
    console.log(
      `Database already has ${existingCount} products (target=${targetTotal}). Nothing to add.`,
    );
    return;
  }

  const existingStressRows = await Product.scope("withDeleted").findAll({
    where: { sku: { [Op.like]: `${STRESS_SKU_PREFIX}%` } },
    attributes: ["sku"],
    raw: true,
  });
  let maxSeq = 0;
  for (const row of existingStressRows) {
    const suffix = Number(String(row.sku || "").slice(STRESS_SKU_PREFIX.length));
    if (Number.isInteger(suffix) && suffix > maxSeq) {
      maxSeq = suffix;
    }
  }
  const maxSort = (await Product.max("sortControl")) || existingCount;

  const { productPayloads, productImageAssignments } = buildProductPayloads({
    toCreate,
    maxSeq,
    maxSort,
    tree: SUPERMARKET_TREE,
    categoryMap,
    subcategoryMap,
    subImageKeys,
  });

  const { insertedProducts, insertedFiles } = await bulkInsertProductsAndFiles(
    Product,
    File,
    productPayloads,
    productImageAssignments,
    imageMetaMap,
  );

  await invalidateCatalogCaches();

  const [finalCats, finalSubs, finalProds, finalFiles] = await Promise.all([
    Category.count(),
    Subcategory.count(),
    Product.count(),
    File.count(),
  ]);

  console.log(
    `Stress seed complete in ${((Date.now() - t0) / 1000).toFixed(2)}s! Added ${insertedProducts} products & ${insertedFiles} file records.`,
  );
  console.log(
    `DB totals -> Categories: ${finalCats}, Subcategories: ${finalSubs}, Products: ${finalProds}, Files: ${finalFiles}`,
  );
}

module.exports = {
  seedStress1500,
  cleanStressData,
  parseCliArgs,
};
