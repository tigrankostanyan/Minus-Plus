const AppError = require("../../utils/appError");
const { runInTransaction } = require("../../utils/transaction");
const {
  filterCompatiblePackOptions,
  computeLegacyOrderItemStockUnits,
} = require("../../utils/packPrice");
const {
  validateProductBadge,
  validateProductSpecs,
  validateProductStringArray,
} = require("../../utils/schemas");
const repo = require("../../repositories/productRepository");
const DB = require("../../models");
const { File } = DB.models;
const { invalidateProductCaches } = require("./cache");
const {
  sanitizeDescriptionHtml,
  parseBool,
  sanitizeGalleryField,
  parseStockValue,
  parseDiscountEndsAt,
  parseCostPrice,
  resolveUniqueSku,
} = require("./parsers");
const { serializeProduct } = require("./serializers");
const { resolveCategoryAndSubcategory } = require("./categoryLookup");
const {
  deleteRequestedProductFiles,
  attachUploadedProductFiles,
  syncProductDeal,
} = require("./attachments");
const { assignVariantArticles, prepareProductVariants } = require("./variantArticles");

async function create(body, reqFiles = null) {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  const rawSku = typeof body?.sku === "string" ? body.sku.trim() : typeof body?.id === "string" ? body.id.trim() : "";
  if (!name || !slug) {
    throw new AppError("Ապրանքի անվանումը և slug-ը պարտադիր են", 400);
  }
  const sku = await resolveUniqueSku(rawSku, repo);
  const price = Number(body.price);
  if (!Number.isFinite(price) || price < 0 || price > 100_000_000) {
    throw new AppError("Անվավեր գին", 400);
  }
  const costPrice = parseCostPrice(body.costPrice, Math.round(price)) ?? null;
  const stock =
    body.stock !== undefined
      ? parseStockValue(body.stock)
      : 0;
  const badge = validateProductBadge(body.badge);
  const specs = validateProductSpecs(body.specs);
  const packOptions = validateProductStringArray(body.packOptions, {
    fieldName: "packOptions",
    maxItems: 20,
    maxItemLen: 100,
  });
  const unit = String(body.unit || "1 հատ").trim().slice(0, 100);
  const tags = validateProductStringArray(body.tags, {
    fieldName: "tags",
    maxItems: 30,
    maxItemLen: 60,
  });
  const variants = prepareProductVariants(body.variants, unit);
  const effectiveStock =
    variants.length > 0
      ? variants.reduce((sum, v) => sum + v.stock, 0)
      : stock;
  const { categoryId, subcategoryId } = await resolveCategoryAndSubcategory(body);

  const created = await runInTransaction(async (t) => {
    const maxSort = await repo.findMaxSortControl();
    const product = await repo.create(
      {
        sku: sku.slice(0, 100),
        slug: slug.slice(0, 200),
        name: name.slice(0, 250),
        categoryId,
        subcategoryId,
        price: Math.round(price),
        costPrice,
        oldPrice: (() => {
          if (body.oldPrice === undefined || body.oldPrice === null || body.oldPrice === "") return null;
          const parsedOld = Number(body.oldPrice);
          if (!Number.isFinite(parsedOld) || parsedOld < 0 || parsedOld > 100_000_000) throw new AppError("Անվավեր հին գին", 400);
          return Math.round(parsedOld);
        })(),
        discountEndsAt: body.oldPrice !== undefined && body.oldPrice !== null && body.oldPrice !== "" ? parseDiscountEndsAt(body.discountEndsAt) ?? null : null,
        unit,
        producer: String(body.producer || "Plus-Minus").trim().slice(0, 150),
        stock: effectiveStock,
        image: body.image ? String(body.image).trim().slice(0, 500) : null,
        gallery: sanitizeGalleryField(body.gallery),
        badge,
        description: sanitizeDescriptionHtml(body.description),
        specs,
        packOptions,
        tags,
        variants: [],
        isPopular: Boolean(parseBool(body.isPopular)),
        isFeatured: Boolean(parseBool(body.isFeatured)),
        isNew: Boolean(parseBool(body.isNew)),
        isTopSelling: Boolean(parseBool(body.isTopSelling)),
        isTrending: Boolean(parseBool(body.isTrending)),
        isActive: parseBool(body.isActive) ?? true,
        sortControl:
          body.sortControl !== undefined && body.sortControl !== null && body.sortControl !== "" && Number.isInteger(Number(body.sortControl))
            ? Number(body.sortControl)
            : maxSort + 1,
      },
      t,
    );
    if (variants.length > 0) {
      await repo.update(product, { variants: assignVariantArticles(product, variants) }, t);
    }
    await attachUploadedProductFiles(product, reqFiles, t, body);
    if (body.isDealOfTheDay !== undefined) {
      await syncProductDeal(product, body, t);
    }
    await t.commit();
    return product;
  });

  await invalidateProductCaches();
  const full = await repo.findById(created.id);
  return serializeProduct(full);
}

async function update(idOrSlug, body, reqFiles = null) {
  const product = await repo.findByIdentifier(idOrSlug);
  if (!product) throw new AppError("Ապրանքը չի գտնվել", 404);

  const payload = {};
  if (body.category !== undefined || body.categoryId !== undefined || body.subcategory !== undefined || body.subcategoryId !== undefined) {
    const resolved = await resolveCategoryAndSubcategory(body, product);
    payload.categoryId = resolved.categoryId;
    payload.subcategoryId = resolved.subcategoryId;
  }

  for (const key of ["sku", "slug", "name", "unit", "producer", "image"]) {
    if (typeof body?.[key] === "string") payload[key] = body[key].trim();
  }
  if (typeof body?.description === "string") {
    payload.description = sanitizeDescriptionHtml(body.description);
  }
  if (body?.image === null) {
    payload.image = "";
  }
  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0 || price > 100_000_000) {
      throw new AppError("Անվավեր գին", 400);
    }
    payload.price = Math.round(price);
  }
  const effectivePrice = payload.price ?? Number(product.price);
  if (body.costPrice !== undefined) {
    payload.costPrice = parseCostPrice(body.costPrice, effectivePrice);
  } else if (product.costPrice && effectivePrice < Number(product.costPrice)) {
    throw new AppError(`Վերջնական գինը (${effectivePrice} ֏) չի կարող ցածր լինել ինքնարժեքից (${product.costPrice} ֏)`, 400);
  }
  if (body.oldPrice !== undefined) {
    if (body.oldPrice === null || body.oldPrice === "") {
      payload.oldPrice = null;
      payload.discountEndsAt = null;
    } else {
      const parsedOld = Number(body.oldPrice);
      if (!Number.isFinite(parsedOld) || parsedOld < 0 || parsedOld > 100_000_000) {
        throw new AppError("Անվավեր հին գին", 400);
      }
      payload.oldPrice = Math.round(parsedOld);
    }
  }
  if (body.discountEndsAt !== undefined && payload.oldPrice !== null) {
    payload.discountEndsAt = parseDiscountEndsAt(body.discountEndsAt);
  }
  if (body.stock !== undefined) {
    payload.stock = parseStockValue(body.stock);
  }
  if (body.gallery !== undefined) {
    payload.gallery = sanitizeGalleryField(body.gallery);
  }
  if (body.badge !== undefined) {
    payload.badge = validateProductBadge(body.badge);
  }
  if (body.specs !== undefined) {
    payload.specs = validateProductSpecs(body.specs);
  }
  if (body.packOptions !== undefined) {
    payload.packOptions = validateProductStringArray(body.packOptions, {
      fieldName: "packOptions",
      maxItems: 20,
      maxItemLen: 100,
    });
  } else if (payload.unit !== undefined) {
    payload.packOptions = filterCompatiblePackOptions(payload.unit, product.packOptions);
  }
  if (body.tags !== undefined) {
    payload.tags = validateProductStringArray(body.tags, {
      fieldName: "tags",
      maxItems: 30,
      maxItemLen: 60,
    });
  }
  if (body.variants !== undefined) {
    const validatedVariants = prepareProductVariants(
      body.variants,
      payload.unit ?? product.unit,
    );
    payload.variants = validatedVariants;
    if (validatedVariants.length > 0) {
      payload.stock = validatedVariants.reduce((sum, v) => sum + v.stock, 0);
    }
  }
  for (const boolKey of [
    "isPopular",
    "isFeatured",
    "isNew",
    "isTopSelling",
    "isTrending",
    "isActive",
  ]) {
    const parsedBool = parseBool(body[boolKey]);
    if (parsedBool !== undefined) payload[boolKey] = parsedBool;
  }
  if (body.sortControl !== undefined && Number.isInteger(Number(body.sortControl))) {
    payload.sortControl = Number(body.sortControl);
  }

  const shouldClearUploadedImage =
    !reqFiles?.product_img &&
    (parseBool(body?.clearImage) === true ||
      (typeof body?.image === "string" && /^https?:\/\//i.test(body.image.trim())));

  const packOrUnitChanged =
    (payload.unit !== undefined && payload.unit !== product.unit) ||
    payload.packOptions !== undefined;

  await runInTransaction(async (t) => {
    if (payload.variants?.length) {
      const current = await repo.findByIdForUpdate(product.id, t);
      if (!current) throw new AppError("Ապրանքը չի գտնվել", 404);
      payload.variants = assignVariantArticles(current, payload.variants);
    }
    if (packOrUnitChanged) {
      const OrderItemModel = DB.models?.OrderItem;
      if (OrderItemModel && typeof OrderItemModel.findAll === "function") {
        const legacyItems = await OrderItemModel.findAll({
          where: { productId: product.id, stockUnits: null },
          attributes: ["id", "quantity", "selectedPack", "stockUnits", "stockUnitsStatus"],
          transaction: t,
        });
        const snapshotProduct = {
          unit: product.unit,
          packOptions: product.packOptions,
        };
        for (const item of legacyItems || []) {
          // Never auto-fill quantities that are awaiting manual review.
          if (item.stockUnitsStatus === "needs_review") continue;
          const computedUnits = computeLegacyOrderItemStockUnits(item, snapshotProduct);
          if (computedUnits > 0) {
            if (typeof item.update === "function") {
              await item.update({ stockUnits: computedUnits }, { transaction: t });
            } else if (typeof OrderItemModel.update === "function") {
              await OrderItemModel.update(
                { stockUnits: computedUnits },
                { where: { id: item.id }, transaction: t },
              );
            }
          }
        }
      }
    }
    await repo.update(product, payload, t);
    if (shouldClearUploadedImage) {
      await File.destroy({
        where: { table_name: "products", row_id: product.id, name_used: "product_img" },
        individualHooks: true,
        transaction: t,
      });
    }
    await deleteRequestedProductFiles(product, body?.deletedFileIds, t);
    await attachUploadedProductFiles(product, reqFiles, t, body);
    if (body.isDealOfTheDay !== undefined) {
      await syncProductDeal(product, body, t);
    }
    await t.commit();
  });

  await invalidateProductCaches();
  const full = await repo.findById(product.id);
  return serializeProduct(full);
}

module.exports = {
  create,
  update,
};
