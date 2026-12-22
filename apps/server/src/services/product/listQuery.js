const cache = require("../../utils/cache");
const repo = require("../../repositories/productRepository");
const DB = require("../../models");
const { Deal } = DB.models;
const { PRODUCTS_PAGE_TTL } = require("../../constants/cache");
const { getProductCacheVersion } = require("./cache");
const { serializeProduct, serializeProductCard } = require("./serializers");
const { resolveCategoryLookup } = require("./categoryLookup");
const { buildDbQuery } = require("./queryBuilder");

// In-flight promise coalescing to prevent cache-stampede DB spikes on cold misses.
const _inFlightPages = new Map();
const MAX_PUBLIC_PAGE = 200;

async function runPaginatedQuery(query, { includeInactive, page, limit, offset, serializer, slim = false }) {
  const { Op } = DB.Sequelize;
  const needsCategoryLookup = Boolean(
    (query.category && query.category !== "all") ||
      (typeof query.subcategory === "string" && query.subcategory.trim() && query.subcategory.trim() !== "none") ||
      (typeof query.q === "string" && query.q.trim()) ||
      (typeof query.query === "string" && query.query.trim()) ||
      query.tab === "dairy" ||
      query.tab === "fruits",
  );
  const lookup = needsCategoryLookup ? await resolveCategoryLookup() : null;
  let dealProductIds = null;
  if (query.tab === "deal") {
    const activeDeals = await Deal.findAll({
      where: {
        isActive: true,
        [Op.or]: [{ endsAt: null }, { endsAt: { [Op.gt]: new Date() } }],
      },
      attributes: ["productId"],
      raw: true,
    });
    dealProductIds = activeDeals.map((d) => d.productId);
  }
  let built = buildDbQuery(query, { includeInactive, lookup, dealProductIds });
  if (built.empty) {
    return {
      products: [],
      total: 0,
      page,
      limit,
      totalPages: 1,
      fromCache: false,
    };
  }

  let pageData;
  try {
    if (built.deferredSearchUnion && typeof repo.findSearchCandidateIds === "function") {
      const unionIds = await repo.findSearchCandidateIds({
        includeInactive,
        ...built.deferredSearchUnion,
      });
      if (unionIds.length === 0) {
        return {
          products: [],
          total: 0,
          page,
          limit,
          totalPages: 1,
          fromCache: false,
        };
      }
      const andClauses = [...(built.andClauses || []), { id: { [Op.in]: unionIds } }];
      for (const tag of built.tagList || []) {
        andClauses.push(
          DB.Sequelize.where(
            DB.Sequelize.fn(
              "JSON_CONTAINS",
              DB.Sequelize.col("products.tags"),
              JSON.stringify(tag),
            ),
            1,
          ),
        );
      }
      built = {
        ...built,
        where: { ...built.where, [Op.and]: andClauses },
      };
    }

    pageData = await repo.findPageIds({
      where: built.where,
      include: built.include,
      order: built.order,
      limit,
      offset,
    });
  } catch (err) {
    // Graceful fallback if FULLTEXT index is not present (e.g. fresh test schema).
    const msg = String(err?.original?.code || err?.message || "");
    if (msg.includes("ER_FT_MATCHING_KEY_NOT_FOUND") || msg.includes("FULLTEXT")) {
      built = buildDbQuery(query, { includeInactive, lookup, forceLikeSearch: true });
      pageData = await repo.findPageIds({
        where: built.where,
        include: built.include,
        order: built.order,
        limit,
        offset,
      });
    } else {
      throw err;
    }
  }

  const { rows: idRows, count: total } = pageData;
  const ids = idRows.map((r) => r.id);
  if (ids.length === 0) {
    return {
      products: [],
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      fromCache: false,
    };
  }

  const fullRows = await repo.findByIdsWithIncludes(ids, { slim });
  const byId = new Map(fullRows.map((row) => [row.id, serializer(row)]));
  const products = ids.map((id) => byId.get(id)).filter(Boolean);
  return {
    products,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    fromCache: false,
  };
}

async function listPaginated(query = {}, { includeInactive = false } = {}) {
  const maxLimit = includeInactive ? 200 : 100;
  const rawPage = Math.max(1, parseInt(query.page, 10) || 1);
  const page = includeInactive ? rawPage : Math.min(MAX_PUBLIC_PAGE, rawPage);
  const limit = Math.max(1, Math.min(maxLimit, parseInt(query.limit, 10) || 24));
  const offset = (page - 1) * limit;
  const slim = query.fields === "card";
  const serializer = slim ? serializeProductCard : serializeProduct;

  if (!includeInactive) {
    const normTags = Array.isArray(query.tags)
      ? query.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10).sort().join(",")
      : typeof query.tags === "string"
        ? query.tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10).sort().join(",")
        : "";
    const normQ = (
      typeof query.q === "string"
        ? query.q.trim()
        : typeof query.query === "string"
          ? query.query.trim()
          : ""
    )
      .slice(0, 120)
      .toLowerCase();

    const isCacheableSearch = Boolean(normQ) && !normTags && page <= 5 && normQ.length <= 80;
    // Prevent Redis cache key explosion on tag filters, long queries, or deep pages.
    if ((!isCacheableSearch && normQ) || normTags || page > 10) {
      const cappedQuery = normTags ? { ...query, tags: normTags } : query;
      return runPaginatedQuery(cappedQuery, {
        includeInactive: false,
        page,
        limit,
        offset,
        serializer,
        slim,
      });
    }

    const ver = await getProductCacheVersion();
    const normMaxPrice =
      query.maxPrice !== undefined && query.maxPrice !== "" && Number.isFinite(Number(query.maxPrice))
        ? String(Number(query.maxPrice))
        : "";
    const cacheKey = `products:v${ver}:page:${JSON.stringify({
      p: page,
      l: limit,
      c: query.category && query.category !== "all" ? String(query.category).trim() : "",
      sc: typeof query.subcategory === "string" ? query.subcategory.trim() : "",
      mp: normMaxPrice,
      tb: typeof query.tab === "string" ? query.tab.trim() : "",
      st: typeof query.sort === "string" ? query.sort.trim() : "",
      ...(isCacheableSearch ? { q: normQ } : {}),
      f: slim ? "card" : "full",
    })}`;

    const cached = await cache.get(cacheKey);
    if (cached) {
      return { ...cached, fromCache: true };
    }

    if (_inFlightPages.has(cacheKey)) {
      return _inFlightPages.get(cacheKey);
    }

    const ttl = isCacheableSearch ? 20 : PRODUCTS_PAGE_TTL;
    const promise = (async () => {
      try {
        const result = await runPaginatedQuery(query, {
          includeInactive: false,
          page,
          limit,
          offset,
          serializer,
          slim,
        });
        await cache.set(cacheKey, result, ttl);
        return result;
      } finally {
        _inFlightPages.delete(cacheKey);
      }
    })();

    _inFlightPages.set(cacheKey, promise);
    return promise;
  }

  return runPaginatedQuery(query, {
    includeInactive: true,
    page,
    limit,
    offset,
    serializer,
  });
}

async function list(query = {}) {
  const includeInactive = query.includeInactive === "true" || query.includeInactive === true;
  return listPaginated(query, { includeInactive });
}

module.exports = {
  runPaginatedQuery,
  listPaginated,
  list,
};
