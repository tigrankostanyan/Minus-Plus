const AppError = require("../../utils/appError");
const cache = require("../../utils/cache");
const { computeLegacyOrderItemStockUnits } = require("../../utils/packPrice");
const DB = require("../../models");
const { Order, OrderItem, Product } = DB.models;
const {
  PRODUCTS_ALL_KEY,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
  CATEGORIES_ALL_KEY,
  DEALS_ALL_KEY,
} = require("../../constants/cache");

async function listStockReviewItems({ page = 1, limit = 50 } = {}) {
  const safeLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 50));
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const { count, rows } = await OrderItem.findAndCountAll({
    where: { stockUnitsStatus: "needs_review" },
    order: [["id", "ASC"]],
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit,
  });
  const orderIds = Array.from(new Set(rows.map((r) => r.orderId)));
  const orders = orderIds.length
    ? await Order.findAll({
        where: { id: orderIds },
        attributes: ["id", "orderNumber", "status", "createdAt"],
        raw: true,
      })
    : [];
  const byId = new Map(orders.map((o) => [o.id, o]));
  const items = rows.map((r) => {
    const o = byId.get(r.orderId);
    return {
      ...r.toJSON(),
      orderNumber: o?.orderNumber ?? null,
      orderStatus: o?.status ?? null,
      orderCreatedAt: o?.createdAt ?? null,
    };
  });
  return { items, total: count, page: safePage, limit: safeLimit };
}

async function resolveStockReviewItem(itemId, stockUnits) {
  const units = Number(stockUnits);
  if (!Number.isInteger(units) || units < 1 || units > 1000000) {
    throw new AppError("stockUnits must be a positive integer", 400);
  }
  const item = await OrderItem.findByPk(itemId);
  if (!item || item.stockUnitsStatus !== "needs_review") {
    throw new AppError("Review item not found", 404);
  }
  await item.update({ stockUnits: units, stockUnitsStatus: "resolved" });
  return item;
}

async function restoreOrderInventory(items, t) {
  // Never restore stock from unverified legacy quantities.
  const unresolved = items.filter((i) => i.stockUnitsStatus === "needs_review");
  if (unresolved.length > 0) {
    throw new AppError(
      `Պատվերի ապրանքների քանակները պահանջում են ձեռքով ստուգում (order item ids: ${unresolved
        .map((i) => i.id)
        .join(", ")})`,
      409,
    );
  }
  const itemsByProductId = new Map();
  for (const item of items) {
    if (!item.productId || !item.quantity) continue;
    const list = itemsByProductId.get(item.productId) || [];
    list.push(item);
    itemsByProductId.set(item.productId, list);
  }
  const sortedIds = Array.from(itemsByProductId.keys()).sort((a, b) => a - b);
  if (sortedIds.length > 0) {
    const products = await Product.findAll({
      where: { id: sortedIds },
      order: [["id", "ASC"]],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    for (const product of products) {
      const productItems = itemsByProductId.get(product.id) || [];
      const productVariants = Array.isArray(product.variants) ? product.variants : [];
      if (productVariants.length > 0) {
        const restoreByVariantId = new Map();
        let unattributedUnits = 0;
        for (const item of productItems) {
          const units = computeLegacyOrderItemStockUnits(item, product);
          if (units <= 0) continue;
          if (item.variantId && productVariants.some((v) => v && v.id === item.variantId)) {
            restoreByVariantId.set(
              item.variantId,
              (restoreByVariantId.get(item.variantId) || 0) + units,
            );
          } else {
            unattributedUnits += units;
          }
        }
        if (restoreByVariantId.size > 0 || unattributedUnits > 0) {
          const updatedVariants = productVariants.map((v) => {
            const add = restoreByVariantId.get(v.id) || 0;
            return add > 0
              ? { ...v, stock: Math.max(0, Math.trunc(Number(v.stock) || 0)) + add }
              : v;
          });
          const nextStock =
            updatedVariants.reduce(
              (sum, v) => sum + Math.max(0, Math.trunc(Number(v.stock) || 0)),
              0,
            ) + unattributedUnits;
          await product.update(
            { variants: updatedVariants, stock: nextStock },
            { transaction: t },
          );
        }
      } else {
        let addStockUnits = 0;
        for (const item of productItems) {
          addStockUnits += computeLegacyOrderItemStockUnits(item, product);
        }
        if (addStockUnits > 0) {
          await product.update({ stock: product.stock + addStockUnits }, { transaction: t });
        }
      }
    }
  }
}

async function invalidateCatalogCachesAfterRestore() {
  await Promise.all([
    cache.del(PRODUCTS_ALL_KEY),
    cache.del(PRODUCTS_HOME_KEY),
    cache.del(`${PRODUCTS_HOME_KEY}:card`),
    typeof cache.set === "function"
      ? cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400)
      : Promise.resolve(),
    cache.del(CATEGORIES_ALL_KEY),
    cache.del(DEALS_ALL_KEY),
  ]);
}

module.exports = {
  listStockReviewItems,
  resolveStockReviewItem,
  restoreOrderInventory,
  invalidateCatalogCachesAfterRestore,
};
