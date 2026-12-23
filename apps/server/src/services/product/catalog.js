const AppError = require("../../utils/appError");
const cache = require("../../utils/cache");
const repo = require("../../repositories/productRepository");
const DB = require("../../models");
const { Category, Deal, Order, OrderItem } = DB.models;
const { PRODUCTS_TTL, PRODUCT_DETAIL_TTL } = require("../../constants/cache");
const { getProductCacheVersion } = require("./cache");
const { serializeProduct, serializeProductCard } = require("./serializers");
const { resolveCategoryLookup } = require("./categoryLookup");

// In-flight promise coalescing to prevent cache-stampede DB spikes on cold misses.
const _inFlightHome = new Map();
const _inFlightDetails = new Map();
let _inFlightSitemap = null;

async function getHomeCatalog({ slim = false } = {}) {
  const ver = await getProductCacheVersion();
  const cacheKey = `products:v${ver}:home:${slim ? "card" : "full"}`;
  const cached = await cache.get(cacheKey);
  if (cached) return { products: cached, fromCache: true };

  if (_inFlightHome.has(cacheKey)) {
    return _inFlightHome.get(cacheKey);
  }

  const promise = (async () => {
    try {
      const { Op } = DB.Sequelize;
      const popularOrder = [
        ["isPopular", "DESC"],
        ["id", "DESC"],
      ];
      const lookup = await resolveCategoryLookup();
      const dynamicCategoryIds = Array.from(lookup.categoryIdBySlug.values()).slice(0, 8);

      const recentOrder = [
        ["updatedAt", "DESC"],
        ["id", "DESC"],
      ];
      const [
        allIds,
        featuredIds,
        popularIds,
        newIds,
        topSellingIds,
        trendingIds,
        activeDeals,
        salesRows,
        ...categoryGroups
      ] = await Promise.all([
        repo.findTopIds({ where: { isActive: true }, order: popularOrder, limit: 10 }),
        repo.findTopIds({ where: { isActive: true, isFeatured: true }, order: recentOrder, limit: 10 }),
        repo.findTopIds({ where: { isActive: true, isPopular: true }, order: recentOrder, limit: 10 }),
        repo.findTopIds({ where: { isActive: true, isNew: true }, order: recentOrder, limit: 10 }),
        repo.findTopIds({ where: { isActive: true, isTopSelling: true }, order: recentOrder, limit: 3 }),
        repo.findTopIds({ where: { isActive: true, isTrending: true }, order: recentOrder, limit: 3 }),
        Deal.findAll({
          where: {
            isActive: true,
            [Op.or]: [{ endsAt: null }, { endsAt: { [Op.gt]: new Date() } }],
          },
          attributes: ["productId"],
          raw: true,
        }),
        OrderItem && Order
          ? OrderItem.findAll({
              attributes: [
                "productId",
                [DB.Sequelize.fn("SUM", DB.Sequelize.col("order_items.quantity")), "soldCount"],
              ],
              include: [
                {
                  model: Order,
                  as: "order",
                  attributes: [],
                  where: { status: { [Op.ne]: "CANCELLED" } },
                  required: true,
                },
              ],
              where: { productId: { [Op.ne]: null } },
              group: ["order_items.productId"],
              order: [[DB.Sequelize.literal("soldCount"), "DESC"]],
              limit: 20,
              raw: true,
            }).catch(() => [])
          : Promise.resolve([]),
        ...dynamicCategoryIds.map((catId) =>
          repo.findTopIds({
            where: { isActive: true, categoryId: catId },
            order: popularOrder,
            limit: 10,
          }),
        ),
      ]);

      const salesByProductId = new Map();
      for (const row of salesRows || []) {
        if (row && row.productId != null) {
          salesByProductId.set(Number(row.productId), Number(row.soldCount || 0));
        }
      }

      const idSet = new Set();
      for (const group of [
        allIds,
        featuredIds,
        popularIds,
        newIds,
        topSellingIds,
        trendingIds,
        ...categoryGroups,
      ]) {
        for (const row of group) {
          if (row && row.id) idSet.add(row.id);
        }
      }
      for (const deal of activeDeals) {
        if (deal && deal.productId) idSet.add(deal.productId);
      }
      for (const productId of salesByProductId.keys()) {
        idSet.add(productId);
      }

      const uniqueIds = Array.from(idSet);
      const fullRows = await repo.findByIdsWithIncludes(uniqueIds);
      const serializer = slim ? serializeProductCard : serializeProduct;
      const products = fullRows
        .map((row) => {
          const item = serializer(row);
          const soldCount = salesByProductId.get(Number(item.dbId)) || 0;
          return soldCount > 0 ? { ...item, soldCount } : item;
        })
        .sort(
          (a, b) =>
            Number(Boolean(b.isPopular)) - Number(Boolean(a.isPopular)) ||
            Number(b.dbId || 0) - Number(a.dbId || 0),
        );

      await cache.set(cacheKey, products, PRODUCTS_TTL);
      return { products, fromCache: false };
    } finally {
      _inFlightHome.delete(cacheKey);
    }
  })();

  _inFlightHome.set(cacheKey, promise);
  return promise;
}

async function getSitemapEntries() {
  const ver = await getProductCacheVersion();
  const cacheKey = `products:v${ver}:sitemap`;
  const cached = await cache.get(cacheKey);
  if (Array.isArray(cached)) return { entries: cached, fromCache: true };

  if (_inFlightSitemap) {
    return _inFlightSitemap;
  }

  _inFlightSitemap = (async () => {
    try {
      const rows = await repo.findSitemapEntries();
      const entries = (rows || []).map((row) => ({
        id: row.sku,
        slug: row.slug,
        updatedAt: row.updatedAt,
      }));
      await cache.set(cacheKey, entries, 600);
      return { entries, fromCache: false };
    } finally {
      _inFlightSitemap = null;
    }
  })();

  return _inFlightSitemap;
}

async function getByIdentifier(idOrSlug) {
  const normalizedKey = String(idOrSlug || "").trim().toLowerCase();
  const ver = await getProductCacheVersion();
  const cacheKey = `products:v${ver}:detail:${normalizedKey}`;
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  if (_inFlightDetails.has(cacheKey)) {
    return _inFlightDetails.get(cacheKey);
  }

  const promise = (async () => {
    try {
      const row = await repo.findByIdentifier(idOrSlug);
      if (!row || row.isActive === false) throw new AppError("Ապրանքը չի գտնվել", 404);
      const product = serializeProduct(row);

      let related = [];
      if (row.categoryId) {
        const relatedIdRows = await repo.findRelatedIds(row.categoryId, row.id, 5);
        const relatedIds = relatedIdRows.map((r) => r.id);
        if (relatedIds.length > 0) {
          const relatedRows = await repo.findByIdsWithIncludes(relatedIds, { slim: true });
          const byId = new Map(relatedRows.map((r) => [r.id, serializeProductCard(r)]));
          related = relatedIds.map((id) => byId.get(id)).filter(Boolean);
        }
      }

      const result = {
        product,
        related,
      };
      await cache.set(cacheKey, result, PRODUCT_DETAIL_TTL);
      return result;
    } finally {
      _inFlightDetails.delete(cacheKey);
    }
  })();

  _inFlightDetails.set(cacheKey, promise);
  return promise;
}

async function getByIdentifiers(rawIds, { slim = false } = {}) {
  const list = Array.isArray(rawIds)
    ? rawIds
    : typeof rawIds === "string"
      ? rawIds.split(",")
      : [];

  const normalized = [];
  const seenIds = new Set();
  for (const item of list) {
    const id = String(item || "").trim();
    if (!id || id.length > 64 || seenIds.has(id)) continue;
    seenIds.add(id);
    normalized.push(id);
    if (normalized.length >= 100) break;
  }

  if (normalized.length === 0) {
    return { products: [] };
  }

  const rows = await repo.findByIdentifiers(normalized);
  const serializer = slim ? serializeProductCard : serializeProduct;
  const serialized = rows.map(serializer);

  const byKey = new Map();
  for (const product of serialized) {
    byKey.set(product.id, product);
    if (product.dbId !== undefined && product.dbId !== null) {
      byKey.set(String(product.dbId), product);
    }
  }

  const ordered = [];
  const emitted = new Set();
  for (const reqId of normalized) {
    const match = byKey.get(reqId);
    if (match && !emitted.has(match.id)) {
      emitted.add(match.id);
      ordered.push(match);
    }
  }
  for (const product of serialized) {
    if (!emitted.has(product.id)) {
      emitted.add(product.id);
      ordered.push(product);
    }
  }

  return { products: ordered };
}

module.exports = {
  getHomeCatalog,
  getSitemapEntries,
  getByIdentifier,
  getByIdentifiers,
};
