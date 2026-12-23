const AppError = require("../utils/appError");
const cache = require("../utils/cache");
const { normalizeReorderIds } = require("../utils/reorder");
const { runInTransaction } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");
const Files = require("../controllers/File");
const repo = require("../repositories/categoryRepository");
const DB = require("../models");
const {
  CATEGORIES_ALL_KEY,
  CATEGORIES_LOOKUP_KEY,
  CATEGORIES_LOOKUP_TTL,
  CATEGORIES_TTL,
  PRODUCTS_ALL_KEY,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
} = require("../constants/cache");
const {
  buildSubcategoryTree,
  serializeCategory,
  parseBoolField,
  parseSubcategoriesField,
  createSubcategoriesForCategory,
  syncSubcategoriesForCategory,
} = require("./category.helpers");

let _inFlightCategories = null;
let _inFlightLookup = null;

async function invalidateCategoryAndProductCaches() {
  await Promise.all([
    cache.del(CATEGORIES_ALL_KEY),
    cache.del(CATEGORIES_LOOKUP_KEY),
    cache.del(PRODUCTS_ALL_KEY),
    cache.del(PRODUCTS_HOME_KEY),
    cache.del(`${PRODUCTS_HOME_KEY}:card`),
    typeof cache.set === "function"
      ? cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400)
      : Promise.resolve(),
  ]);
}

async function getLookup() {
  const cached = await cache.get(CATEGORIES_LOOKUP_KEY);
  if (Array.isArray(cached)) return cached;

  if (_inFlightLookup) return _inFlightLookup;

  _inFlightLookup = (async () => {
    try {
      const { categories, subcategories } = await repo.findLookup();
      const subsByCatId = new Map();
      for (const sub of subcategories) {
        const list = subsByCatId.get(sub.categoryId) || [];
        list.push(sub);
        subsByCatId.set(sub.categoryId, list);
      }
      const lookup = categories.map((cat) => ({
        dbId: cat.id,
        slug: cat.slug,
        name: cat.name,
        subcategories: buildSubcategoryTree(
          subsByCatId.get(cat.id) || [],
          cat.id,
          () => 0,
        ),
      }));
      await cache.set(CATEGORIES_LOOKUP_KEY, lookup, CATEGORIES_LOOKUP_TTL);
      return lookup;
    } finally {
      _inFlightLookup = null;
    }
  })();

  return _inFlightLookup;
}

async function list({ includeInactive = false } = {}) {
  if (!includeInactive) {
    const cached = await cache.get(CATEGORIES_ALL_KEY);
    if (cached) return { categories: cached, fromCache: true };

    if (_inFlightCategories) {
      return _inFlightCategories;
    }

    _inFlightCategories = (async () => {
      try {
        const [rows, counts] = await Promise.all([
          repo.findAll({ includeInactive: false }),
          typeof repo.findProductCounts === "function"
            ? repo.findProductCounts({ includeInactive: false })
            : Promise.resolve(null),
        ]);
        const categories = rows.map((row) => serializeCategory(row, counts));
        await cache.set(CATEGORIES_ALL_KEY, categories, CATEGORIES_TTL);
        return { categories, fromCache: false };
      } finally {
        _inFlightCategories = null;
      }
    })();

    return _inFlightCategories;
  }

  const [rows, counts] = await Promise.all([
    repo.findAll({ includeInactive: true }),
    typeof repo.findProductCounts === "function"
      ? repo.findProductCounts({ includeInactive: true })
      : Promise.resolve(null),
  ]);
  const categories = rows.map((row) => serializeCategory(row, counts));
  return { categories, fromCache: false };
}

async function getByIdOrSlug(idOrSlug, { includeInactive = false } = {}) {
  const str = String(idOrSlug || "").trim();
  const num = Number(str);
  const row =
    Number.isInteger(num) && num > 0
      ? await repo.findById(num)
      : await repo.findBySlug(str);
  if (!row || (!includeInactive && row.isActive === false)) {
    throw new AppError("Կատեգորիան չի գտնվել", 404);
  }
  return serializeCategory(row);
}

async function create(body, files = null) {
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!slug || !name) {
    throw new AppError("Կատեգորիայի slug-ը և անվանումը պարտադիր են", 400);
  }
  if (!files?.category_img) {
    throw new AppError("Կատեգորիայի նկարը պարտադիր է", 400);
  }
  const existing = await repo.findBySlug(slug);
  if (existing) throw new AppError("Այս slug-ով կատեգորիա արդեն կա", 409);

  const parsedSubcategories = parseSubcategoriesField(body?.subcategories);
  const parsedIsActive = parseBoolField(body?.isActive);

  const created = await runInTransaction(async (t) => {
    const maxSort = await repo.findMaxSortControl();
    const cat = await repo.create(
      {
        slug,
        name,
        isActive: parsedIsActive !== undefined ? parsedIsActive : true,
        sortControl:
          body.sortControl !== undefined &&
          body.sortControl !== null &&
          body.sortControl !== "" &&
          Number.isInteger(Number(body.sortControl))
            ? Number(body.sortControl)
            : maxSort + 1,
      },
      t,
    );

    await createSubcategoriesForCategory(cat.id, parsedSubcategories, t, files);

    if (files?.category_img) {
      await cat.reload({ include: [{ association: "files" }], transaction: t });
      const img = await new Files(cat, files.category_img, { transaction: t }).replace("category_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await cat.createFile({ ...img.table, row_id: cat.id }, { transaction: t });
    }

    await t.commit();
    return cat;
  });

  await invalidateCategoryAndProductCaches();
  return getByIdOrSlug(created.id, { includeInactive: true });
}

async function update(id, body, files = null) {
  const cat = await repo.findById(id);
  if (!cat) throw new AppError("Կատեգորիան չի գտնվել", 404);

  const parsedSubcategories = parseSubcategoriesField(body?.subcategories);
  const parsedIsActive = parseBoolField(body?.isActive);
  const shouldClearImage = !files?.category_img && parseBoolField(body?.clearImage) === true;

  await runInTransaction(async (t) => {
    const payload = {};
    for (const field of ["slug", "name"]) {
      if (typeof body?.[field] === "string" && body[field].trim()) {
        payload[field] = body[field].trim();
      }
    }
    if (parsedIsActive !== undefined) payload.isActive = parsedIsActive;
    if (body?.sortControl !== undefined && body?.sortControl !== "" && Number.isInteger(Number(body.sortControl))) {
      payload.sortControl = Number(body.sortControl);
    }

    await repo.update(cat, payload, t);

    if (shouldClearImage) {
      throw new AppError("Կատեգորիայի նկարը պարտադիր է", 400);
    }

    if (files?.category_img) {
      const img = await new Files(cat, files.category_img, { transaction: t }).replace("category_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await cat.createFile({ ...img.table, row_id: cat.id }, { transaction: t });
    }

    if (Array.isArray(parsedSubcategories)) {
      await syncSubcategoriesForCategory(cat.id, parsedSubcategories, t, files);
    }

    await t.commit();
  });

  await invalidateCategoryAndProductCaches();
  return getByIdOrSlug(cat.id, { includeInactive: true });
}

async function remove(id) {
  const cat = await repo.findById(id);
  if (!cat) throw new AppError("Կատեգորիան չի գտնվել", 404);
  await runInTransaction(async (t) => {
    const productCount = await DB.models.Product.count({
      where: { categoryId: cat.id },
      transaction: t,
    });
    if (productCount > 0) {
      throw new AppError(
        "Կատեգորիայում առկա են ապրանքներ․ նախ տեղափոխեք կամ հեռացրեք ապրանքները",
        409,
      );
    }
    const subIds = (cat.subcategories || []).map((s) => s.id).filter(Boolean);
    if (subIds.length > 0) {
      await DB.models.File.destroy({
        where: { table_name: "subcategories", row_id: subIds },
        individualHooks: true,
        transaction: t,
      });
    }
    await DB.models.File.destroy({
      where: { table_name: "categories", row_id: cat.id },
      individualHooks: true,
      transaction: t,
    });
    await repo.destroy(cat, t);
    await t.commit();
  });
  await invalidateCategoryAndProductCaches();
  return true;
}

async function reorder(ids) {
  const numericIds = await normalizeReorderIds(ids, () => repo.findAllIds(), {
    empty: "ids must be a non-empty array",
    invalid: "Invalid id in ids",
    duplicate: "ids must not contain duplicates",
    coverage: "ids must cover every existing item",
  });
  await runInTransaction(async (t) => {
    await repo.reorder(numericIds, t);
    await t.commit();
  });
  await Promise.all([
    cache.del(CATEGORIES_ALL_KEY),
    cache.del(CATEGORIES_LOOKUP_KEY),
  ]);
}

module.exports = {
  serializeCategory,
  getLookup,
  list,
  getByIdOrSlug,
  create,
  update,
  remove,
  reorder,
};
