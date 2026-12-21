const AppError = require("../utils/appError");
const cache = require("../utils/cache");
const dbCon = require("../utils/db");
const { normalizeReorderIds } = require("../utils/reorder");
const { runInTransaction } = require("../utils/transaction");
const { serializeFiles } = require("../utils/fileDto");
const repo = require("../repositories/categoryRepository");
const DB = require("../models");
const { Subcategory } = DB.models;
const {
  CATEGORIES_ALL_KEY,
  CATEGORIES_LOOKUP_KEY,
  CATEGORIES_LOOKUP_TTL,
  CATEGORIES_TTL,
  PRODUCTS_ALL_KEY,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
} = require("../constants/cache");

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

function buildSubcategoryTree(rawSubs, categoryId, getDirectCount) {
  const subs = Array.isArray(rawSubs) ? rawSubs : [];
  const childrenByParentId = new Map();
  const topLevel = [];

  for (const sub of subs) {
    if (sub.parentId != null) {
      const list = childrenByParentId.get(sub.parentId) || [];
      list.push(sub);
      childrenByParentId.set(sub.parentId, list);
    } else {
      topLevel.push(sub);
    }
  }

  return topLevel.map((sub) => {
    const directCount = getDirectCount(sub.id);
    const rawChildren = childrenByParentId.get(sub.id) || [];
    if (rawChildren.length === 0) {
      return {
        dbId: sub.id,
        parentId: categoryId,
        slug: sub.slug,
        name: sub.name,
        itemCount: directCount,
      };
    }
    const children = rawChildren.map((child) => ({
      dbId: child.id,
      parentId: sub.id,
      slug: child.slug,
      name: child.name,
      itemCount: getDirectCount(child.id),
    }));
    const totalCount =
      directCount + children.reduce((sum, child) => sum + child.itemCount, 0);
    return {
      dbId: sub.id,
      parentId: categoryId,
      slug: sub.slug,
      name: sub.name,
      itemCount: totalCount,
      subcategories: children,
    };
  });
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

function serializeCategory(cat, counts = null) {
  const plain = cat.get ? cat.get({ plain: true }) : cat;
  if (counts && counts.categoryCounts && counts.subcategoryCounts) {
    const subcategories = buildSubcategoryTree(
      plain.subcategories,
      plain.id,
      (subId) => counts.subcategoryCounts.get(subId) || 0,
    );

    return {
      dbId: plain.id,
      parentId: null,
      slug: plain.slug,
      name: plain.name,
      shortName: plain.shortName,
      itemCount: counts.categoryCounts.get(plain.id) || 0,
      bgClass: plain.bgClass,
      iconName: plain.iconName,
      accentColor: plain.accentColor,
      isActive: plain.isActive,
      sortControl: plain.sortControl,
      files: serializeFiles(plain.files),
      subcategories,
    };
  }

  const activeProducts = Array.isArray(plain.products) ? plain.products : [];
  const subCounts = new Map();
  for (const p of activeProducts) {
    if (p.subcategoryId != null) {
      subCounts.set(p.subcategoryId, (subCounts.get(p.subcategoryId) || 0) + 1);
    }
  }
  const subcategories = buildSubcategoryTree(
    plain.subcategories,
    plain.id,
    (subId) => subCounts.get(subId) || 0,
  );

  return {
    dbId: plain.id,
    parentId: null,
    slug: plain.slug,
    name: plain.name,
    shortName: plain.shortName,
    itemCount: activeProducts.length,
    bgClass: plain.bgClass,
    iconName: plain.iconName,
    accentColor: plain.accentColor,
    isActive: plain.isActive,
    sortControl: plain.sortControl,
    files: serializeFiles(plain.files),
    subcategories,
  };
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

async function create(body) {
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!slug || !name) {
    throw new AppError("Կատեգորիայի slug-ը և անվանումը պարտադիր են", 400);
  }
  const existing = await repo.findBySlug(slug);
  if (existing) throw new AppError("Այս slug-ով կատեգորիա արդեն կա", 409);

  const created = await runInTransaction(async (t) => {
    const maxSort = await repo.findMaxSortControl();
    const cat = await repo.create(
      {
        slug,
        name,
        shortName: String(body.shortName || name).trim(),
        bgClass: String(body.bgClass || "bg-emerald-50").trim(),
        iconName: String(body.iconName || "Package").trim(),
        accentColor: String(body.accentColor || "#3BB77E").trim(),
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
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

    if (Array.isArray(body.subcategories) && body.subcategories.length > 0) {
      for (let idx = 0; idx < body.subcategories.length; idx++) {
        const sub = body.subcategories[idx];
        if (!sub?.slug || !sub?.name) continue;
        const createdSub = await Subcategory.create(
          {
            categoryId: cat.id,
            parentId: null,
            slug: String(sub.slug).trim(),
            name: String(sub.name).trim(),
            sortControl: idx + 1,
          },
          { transaction: t },
        );
        if (Array.isArray(sub.subcategories) && sub.subcategories.length > 0) {
          await Subcategory.bulkCreate(
            sub.subcategories
              .filter((child) => child?.slug && child?.name)
              .map((child, cIdx) => ({
                categoryId: cat.id,
                parentId: createdSub.id,
                slug: String(child.slug).trim(),
                name: String(child.name).trim(),
                sortControl: cIdx + 1,
              })),
            { transaction: t },
          );
        }
      }
    }

    await t.commit();
    return cat;
  });

  await invalidateCategoryAndProductCaches();
  return getByIdOrSlug(created.id);
}

async function update(id, body) {
  const cat = await repo.findById(id);
  if (!cat) throw new AppError("Կատեգորիան չի գտնվել", 404);

  await runInTransaction(async (t) => {
    const payload = {};
    for (const field of ["slug", "name", "shortName", "bgClass", "iconName", "accentColor"]) {
      if (typeof body?.[field] === "string" && body[field].trim()) {
        payload[field] = body[field].trim();
      }
    }
    if (typeof body?.isActive === "boolean") payload.isActive = body.isActive;
    if (body?.sortControl !== undefined && Number.isInteger(Number(body.sortControl))) {
      payload.sortControl = Number(body.sortControl);
    }

    await repo.update(cat, payload, t);

    if (Array.isArray(body?.subcategories)) {
      const keptSlugs = new Set();
      const upsertSub = async (sub, parentId, sortOrder) => {
        if (!sub?.slug || !sub?.name) return null;
        const slugStr = String(sub.slug).trim();
        keptSlugs.add(slugStr);
        let record = await Subcategory.findOne({
          where: { slug: slugStr },
          transaction: t,
        });
        if (!record) {
          record = await Subcategory.create(
            {
              categoryId: cat.id,
              parentId,
              slug: slugStr,
              name: String(sub.name).trim(),
              sortControl: sortOrder,
            },
            { transaction: t },
          );
        } else if (record.categoryId !== cat.id) {
          throw new AppError(
            `«${slugStr}» slug-ով ենթակատեգորիան արդեն պատկանում է այլ բաժնի`,
            409,
          );
        } else {
          await record.update(
            {
              parentId,
              name: String(sub.name).trim(),
              sortControl: sortOrder,
            },
            { transaction: t },
          );
        }
        return record;
      };

      for (let i = 0; i < body.subcategories.length; i++) {
        const sub = body.subcategories[i];
        const parentRecord = await upsertSub(sub, null, i + 1);
        if (parentRecord && Array.isArray(sub.subcategories)) {
          for (let j = 0; j < sub.subcategories.length; j++) {
            await upsertSub(sub.subcategories[j], parentRecord.id, j + 1);
          }
        }
      }

      const existingSubs = await Subcategory.findAll({
        where: { categoryId: cat.id },
        transaction: t,
      });
      // Delete removed leaf subcategories first, then removed parent subcategories
      const toRemove = existingSubs.filter((s) => !keptSlugs.has(s.slug));
      toRemove.sort((a, b) => (b.parentId != null ? 1 : 0) - (a.parentId != null ? 1 : 0));
      for (const existingSub of toRemove) {
        const attachedProducts = await DB.models.Product.count({
          where: { subcategoryId: existingSub.id },
          transaction: t,
        });
        const hasRemainingChildren = await Subcategory.count({
          where: { parentId: existingSub.id },
          transaction: t,
        });
        if (attachedProducts === 0 && hasRemainingChildren === 0) {
          await existingSub.destroy({ transaction: t });
        }
      }
    }

    await t.commit();
  });

  await invalidateCategoryAndProductCaches();
  return getByIdOrSlug(cat.id);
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
