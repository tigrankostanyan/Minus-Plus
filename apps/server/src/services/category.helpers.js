const AppError = require("../utils/appError");
const { serializeFiles } = require("../utils/fileDto");
const { throwIfUploadFailed } = require("../utils/upload");
const Files = require("../controllers/File");
const DB = require("../models");
const { Subcategory } = DB.models;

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
        files: serializeFiles(sub.files),
      };
    }
    const children = rawChildren.map((child) => ({
      dbId: child.id,
      parentId: sub.id,
      slug: child.slug,
      name: child.name,
      itemCount: getDirectCount(child.id),
      files: serializeFiles(child.files),
    }));
    const totalCount =
      directCount + children.reduce((sum, child) => sum + child.itemCount, 0);
    return {
      dbId: sub.id,
      parentId: categoryId,
      slug: sub.slug,
      name: sub.name,
      itemCount: totalCount,
      files: serializeFiles(sub.files),
      subcategories: children,
    };
  });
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
      itemCount: counts.categoryCounts.get(plain.id) || 0,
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
    itemCount: activeProducts.length,
    isActive: plain.isActive,
    sortControl: plain.sortControl,
    files: serializeFiles(plain.files),
    subcategories,
  };
}

function parseBoolField(val) {
  if (typeof val === "boolean") return val;
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return undefined;
}

function parseSubcategoriesField(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : undefined;
    } catch {
      throw new AppError("Ենթակատեգորիաների տվյալների սխալ ձևաչափ", 400);
    }
  }
  return undefined;
}

async function applySubcategoryImage(subRecord, subData, files, transaction) {
  if (!subRecord) return;
  const fileKey = `subcategory_img_${subRecord.slug}`;
  const uploadedFile = files?.[fileKey];
  if (uploadedFile) {
    await subRecord.reload({ include: [{ association: "files" }], transaction });
    const img = await new Files(subRecord, uploadedFile, { transaction }).replace("subcategory_img");
    throwIfUploadFailed(img, "Ենթակատեգորիայի նկար վերբեռնելու սխալ");
    await subRecord.createFile({ ...img.table, row_id: subRecord.id }, { transaction });
    return;
  }
  if (subData?.clearImage === true) {
    await DB.models.File.destroy({
      where: { table_name: "subcategories", row_id: subRecord.id },
      individualHooks: true,
      transaction,
    });
  }
}

async function createSubcategoriesForCategory(
  categoryId,
  parsedSubcategories,
  transaction,
  files = null,
) {
  if (!Array.isArray(parsedSubcategories) || parsedSubcategories.length === 0) return;

  for (let idx = 0; idx < parsedSubcategories.length; idx++) {
    const sub = parsedSubcategories[idx];
    if (!sub?.slug || !sub?.name) continue;
    const createdSub = await Subcategory.create(
      {
        categoryId,
        parentId: null,
        slug: String(sub.slug).trim(),
        name: String(sub.name).trim(),
        sortControl: idx + 1,
      },
      { transaction },
    );
    await applySubcategoryImage(createdSub, sub, files, transaction);
    if (Array.isArray(sub.subcategories) && sub.subcategories.length > 0) {
      const validChildren = sub.subcategories.filter((child) => child?.slug && child?.name);
      for (let cIdx = 0; cIdx < validChildren.length; cIdx++) {
        const child = validChildren[cIdx];
        const createdChild = await Subcategory.create(
          {
            categoryId,
            parentId: createdSub.id,
            slug: String(child.slug).trim(),
            name: String(child.name).trim(),
            sortControl: cIdx + 1,
          },
          { transaction },
        );
        await applySubcategoryImage(createdChild, child, files, transaction);
      }
    }
  }
}

async function syncSubcategoriesForCategory(
  categoryId,
  parsedSubcategories,
  transaction,
  files = null,
) {
  const keptSlugs = new Set();

  const upsertSub = async (sub, parentId, sortOrder) => {
    if (!sub?.slug || !sub?.name) return null;
    const slugStr = String(sub.slug).trim();
    keptSlugs.add(slugStr);
    let record = await Subcategory.findOne({
      where: { slug: slugStr },
      transaction,
    });
    if (!record) {
      record = await Subcategory.create(
        {
          categoryId,
          parentId,
          slug: slugStr,
          name: String(sub.name).trim(),
          sortControl: sortOrder,
        },
        { transaction },
      );
    } else if (record.categoryId !== categoryId) {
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
        { transaction },
      );
    }
    await applySubcategoryImage(record, sub, files, transaction);
    return record;
  };

  for (let i = 0; i < parsedSubcategories.length; i++) {
    const sub = parsedSubcategories[i];
    const parentRecord = await upsertSub(sub, null, i + 1);
    if (parentRecord && Array.isArray(sub.subcategories)) {
      for (let j = 0; j < sub.subcategories.length; j++) {
        await upsertSub(sub.subcategories[j], parentRecord.id, j + 1);
      }
    }
  }

  const existingSubs = await Subcategory.findAll({
    where: { categoryId },
    transaction,
  });
  // Delete leaf subcategories before parents so parent FK checks stay satisfied.
  const toRemove = existingSubs.filter((s) => !keptSlugs.has(s.slug));
  toRemove.sort((a, b) => (b.parentId != null ? 1 : 0) - (a.parentId != null ? 1 : 0));
  for (const existingSub of toRemove) {
    const attachedProducts = await DB.models.Product.count({
      where: { subcategoryId: existingSub.id },
      transaction,
    });
    const hasRemainingChildren = await Subcategory.count({
      where: { parentId: existingSub.id },
      transaction,
    });
    if (attachedProducts === 0 && hasRemainingChildren === 0) {
      await DB.models.File.destroy({
        where: { table_name: "subcategories", row_id: existingSub.id },
        individualHooks: true,
        transaction,
      });
      await existingSub.destroy({ transaction });
    }
  }
}

module.exports = {
  buildSubcategoryTree,
  serializeCategory,
  parseBoolField,
  parseSubcategoriesField,
  createSubcategoriesForCategory,
  syncSubcategoriesForCategory,
};
