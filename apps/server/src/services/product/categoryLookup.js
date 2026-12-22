const AppError = require("../../utils/appError");
const categoryService = require("../category.service");
const DB = require("../../models");
const { Category, Subcategory } = DB.models;

async function resolveCategoryLookup() {
  const categoryIdBySlug = new Map();
  const subcategoryIdBySlug = new Map();
  const subcategoryIdsBySlug = new Map();
  const categories = [];
  try {
    const list =
      typeof categoryService.getLookup === "function"
        ? await categoryService.getLookup()
        : (await categoryService.list({ includeInactive: true }))?.categories || [];
    for (const cat of list || []) {
      if (!cat) continue;
      categories.push(cat);
      if (cat.slug && cat.dbId) {
        categoryIdBySlug.set(cat.slug, Number(cat.dbId));
      }
      for (const sub of cat.subcategories || []) {
        if (sub?.slug && sub?.dbId) {
          const subId = Number(sub.dbId);
          subcategoryIdBySlug.set(sub.slug, subId);
          const allIds = [subId];
          for (const child of sub.subcategories || []) {
            if (child?.slug && child?.dbId) {
              const childId = Number(child.dbId);
              subcategoryIdBySlug.set(child.slug, childId);
              subcategoryIdsBySlug.set(child.slug, [childId]);
              allIds.push(childId);
            }
          }
          subcategoryIdsBySlug.set(sub.slug, allIds);
        }
      }
    }
  } catch {
    // Non-fatal fallback
  }
  return { categoryIdBySlug, subcategoryIdBySlug, subcategoryIdsBySlug, categories };
}

async function resolveCategoryAndSubcategory(body, existing = null) {
  let categoryId = existing?.categoryId;
  if (body.categoryId !== undefined) {
    categoryId = Number(body.categoryId);
  } else if (typeof body.category === "string" && body.category.trim()) {
    const cat = await Category.findOne({ where: { slug: body.category.trim() } });
    if (!cat) throw new AppError("Նշված կատեգորիան չի գտնվել", 400);
    categoryId = cat.id;
  }

  let subcategoryId =
    existing && categoryId !== existing.categoryId
      ? null
      : (existing?.subcategoryId ?? null);

  if (body.subcategoryId !== undefined) {
    if (body.subcategoryId === null || body.subcategoryId === "") {
      subcategoryId = null;
    } else {
      const sub = await Subcategory.findByPk(Number(body.subcategoryId));
      if (!sub) throw new AppError("Նշված ենթակատեգորիան չի գտնվել", 400);
      if (categoryId && sub.categoryId !== categoryId) {
        throw new AppError("Ընտրված ենթակատեգորիան չի պատկանում տվյալ կատեգորիային", 400);
      }
      subcategoryId = sub.id;
      if (!categoryId) categoryId = sub.categoryId;
    }
  } else if (body.subcategory !== undefined) {
    if (body.subcategory === null || String(body.subcategory).trim() === "") {
      subcategoryId = null;
    } else {
      const sub = await Subcategory.findOne({
        where: { slug: String(body.subcategory).trim() },
      });
      if (!sub) throw new AppError("Նշված ենթակատեգորիան չի գտնվել", 400);
      if (categoryId && sub.categoryId !== categoryId) {
        throw new AppError("Ընտրված ենթակատեգորիան չի պատկանում տվյալ կատեգորիային", 400);
      }
      subcategoryId = sub.id;
      if (!categoryId) categoryId = sub.categoryId;
    }
  }

  if (!categoryId) {
    throw new AppError("Կատեգորիան պարտադիր է", 400);
  }
  return { categoryId, subcategoryId: subcategoryId ?? null };
}

module.exports = {
  resolveCategoryLookup,
  resolveCategoryAndSubcategory,
};
