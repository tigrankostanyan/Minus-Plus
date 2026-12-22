const cache = require("../../utils/cache");
const {
  PRODUCTS_ALL_KEY,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
  CATEGORIES_ALL_KEY,
  DEALS_ALL_KEY,
} = require("../../constants/cache");

async function getProductCacheVersion() {
  const ver = await cache.get(PRODUCTS_VERSION_KEY);
  return ver ? String(ver) : "1";
}

async function bumpProductCacheVersion() {
  if (typeof cache.set === "function") {
    await cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400);
  }
}

async function invalidateProductCaches() {
  await Promise.all([
    cache.del(PRODUCTS_ALL_KEY),
    cache.del(PRODUCTS_HOME_KEY),
    cache.del(`${PRODUCTS_HOME_KEY}:card`),
    cache.del(CATEGORIES_ALL_KEY),
    cache.del(DEALS_ALL_KEY),
    bumpProductCacheVersion(),
  ]);
}

module.exports = {
  getProductCacheVersion,
  bumpProductCacheVersion,
  invalidateProductCaches,
};
