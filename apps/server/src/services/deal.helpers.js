const DB = require("../models");
const AppError = require("../utils/appError");
const cache = require("../utils/cache");
const { serializeFiles } = require("../utils/fileDto");
const { filterCompatiblePackOptions } = require("../utils/packPrice");
const { resolveRegularPrice } = require("../utils/pricing");
const {
  DEALS_ALL_KEY,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
} = require("../constants/cache");

const { Product } = DB.models;

const DEAL_INCLUDE = [
  {
    model: Product,
    as: "product",
    attributes: ["id", "sku", "slug", "stock", "unit", "packOptions", "price", "oldPrice", "discountEndsAt"],
  },
  { association: "files" },
];

const DEAL_ORDER = [
  ["sortControl", "ASC"],
  ["id", "ASC"],
];

async function invalidateDealCaches() {
  await Promise.all([
    cache.del(DEALS_ALL_KEY),
    cache.del(PRODUCTS_HOME_KEY),
    cache.del(`${PRODUCTS_HOME_KEY}:card`),
    typeof cache.set === "function"
      ? cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400)
      : Promise.resolve(),
  ]);
}

function serializeDeal(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  // Linked product is the price source of truth so stale deal snapshots cannot exceed live price.
  let dealPrice = Math.round(Number(plain.price));
  let dealOldPrice = Math.round(Number(plain.oldPrice));
  if (plain.product && plain.product.price !== undefined) {
    const regular = resolveRegularPrice(plain.product);
    if (Number.isFinite(regular.price) && (!Number.isFinite(dealPrice) || regular.price < dealPrice)) {
      dealPrice = regular.price;
    }
    if (regular.oldPrice !== null && regular.oldPrice > dealPrice) dealOldPrice = regular.oldPrice;
    else if (!(dealOldPrice > dealPrice)) dealOldPrice = dealPrice;
  }
  return {
    id: plain.code,
    dbId: plain.id,
    productId: plain.product?.sku || String(plain.productId),
    name: plain.name,
    producer: plain.producer,
    price: dealPrice,
    oldPrice: dealOldPrice,
    image: plain.image || "",
    files: serializeFiles(plain.files),
    endsAtOffsetHours: Number(plain.endsAtOffsetHours || 24),
    endsAt: plain.endsAt ? new Date(plain.endsAt).toISOString() : null,
    isActive: Boolean(plain.isActive),
    stock: plain.product ? Number(plain.product.stock ?? 0) : undefined,
    unit: plain.product?.unit || undefined,
    packOptions: Array.isArray(plain.product?.packOptions)
      ? filterCompatiblePackOptions(plain.product?.unit, plain.product?.packOptions)
      : undefined,
  };
}

function parseBool(val) {
  if (typeof val === "boolean") return val;
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return undefined;
}

async function findProductByIdOrSku(productId, transaction) {
  const numericPid = Number(productId);
  const product = await Product.findOne({
    where: Number.isInteger(numericPid) ? { id: numericPid } : { sku: String(productId).trim() },
    transaction,
  });
  if (!product) throw new AppError("Ապրանքը չի գտնվել", 404);
  return product;
}

module.exports = {
  DEAL_INCLUDE,
  DEAL_ORDER,
  invalidateDealCaches,
  serializeDeal,
  parseBool,
  findProductByIdOrSku,
};
