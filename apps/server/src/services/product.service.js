const AppError = require("../utils/appError");
const sanitizeHtml = require("sanitize-html");

function sanitizeDescriptionHtml(raw) {
  if (!raw) return "";
  return sanitizeHtml(String(raw).trim().slice(0, 20_000), {
    allowedTags: ["p", "br", "b", "strong", "i", "em", "u", "ul", "ol", "li", "div"],
    allowedAttributes: {},
  }).trim();
}
const cache = require("../utils/cache");
const { normalizeReorderIds } = require("../utils/reorder");
const { runInTransaction } = require("../utils/transaction");
const { throwIfUploadFailed } = require("../utils/upload");
const { serializeFiles } = require("../utils/fileDto");
const Files = require("../controllers/File");
const { escapeLikeSearch } = require("../utils/sqlEscape");
const { sanitizeSearchQuery } = require("../utils/searchSanitize");
const { sanitizeMediaUrl } = require("../security/sanitize");
const {
  arePacksCompatible,
  filterCompatiblePackOptions,
  computeLegacyOrderItemStockUnits,
} = require("../utils/packPrice");
const {
  validateProductBadge,
  validateProductSpecs,
  validateProductStringArray,
} = require("../utils/schemas");
const repo = require("../repositories/productRepository");
const categoryService = require("./category.service");
const DB = require("../models");
const { Category, Subcategory, File, Deal } = DB.models;
const {
  PRODUCTS_ALL_KEY,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
  PRODUCTS_TTL,
  PRODUCTS_PAGE_TTL,
  PRODUCT_DETAIL_TTL,
  CATEGORIES_ALL_KEY,
  DEALS_ALL_KEY,
} = require("../constants/cache");

// In-flight promise coalescing to prevent cache-stampede DB spikes on cold misses.
const _inFlightHome = new Map();
const _inFlightPages = new Map();
const _inFlightDetails = new Map();
let _inFlightSitemap = null;

async function getProductCacheVersion() {
  const ver = await cache.get(PRODUCTS_VERSION_KEY);
  return ver ? String(ver) : "1";
}

async function bumpProductCacheVersion() {
  if (typeof cache.set === "function") {
    await cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400);
  }
}

function parseBool(val) {
  if (typeof val === "boolean") return val;
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return undefined;
}

function parseJsonField(val, fallback) {
  if (val === undefined) return undefined;
  if (val === null || val === "") return fallback;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
}

function sanitizeGalleryField(val) {
  const parsed = parseJsonField(val, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((item) => sanitizeMediaUrl(String(item || "")))
    .filter(Boolean);
}

function resolveEffectivePricing(plain) {
  const rawPrice = Number(plain.price);
  const rawOldPrice =
    plain.oldPrice !== null && plain.oldPrice !== undefined ? Number(plain.oldPrice) : null;
  const discountEndsAtIso = plain.discountEndsAt
    ? new Date(plain.discountEndsAt).toISOString()
    : null;
  const discountExpired =
    Boolean(discountEndsAtIso) && new Date(discountEndsAtIso).getTime() <= Date.now();

  if (discountExpired && rawOldPrice !== null && rawOldPrice > rawPrice) {
    return {
      price: rawOldPrice,
      oldPrice: null,
      discountEndsAt: null,
    };
  }
  return {
    price: rawPrice,
    oldPrice: rawOldPrice,
    discountEndsAt: rawOldPrice !== null && rawOldPrice > rawPrice ? discountEndsAtIso : null,
  };
}

function parseStockValue(raw) {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || !Number.isInteger(raw) || raw < 0) {
      throw new AppError("Պահեստի մնացորդը պետք է լինի ամբողջ թիվ", 400);
    }
    return Math.min(1_000_000, raw);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) {
      throw new AppError("Պահեստի մնացորդը պետք է լինի ամբողջ թիվ", 400);
    }
    const num = Number(trimmed);
    if (!Number.isSafeInteger(num) || num < 0) {
      throw new AppError("Պահեստի մնացորդը պետք է լինի ամբողջ թիվ", 400);
    }
    return Math.min(1_000_000, num);
  }
  throw new AppError("Պահեստի մնացորդը պետք է լինի ամբողջ թիվ", 400);
}

function parseDiscountEndsAt(raw) {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "") return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    throw new AppError("Անվավեր զեղչի գործողության ժամկետ", 400);
  }
  return d;
}

function serializeProduct(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  const pricing = resolveEffectivePricing(plain);
  const activeDeal = Array.isArray(plain.deals)
    ? plain.deals.find(
        (d) => d.isActive && (!d.endsAt || new Date(d.endsAt).getTime() > Date.now()),
      )
    : null;
  return {
    id: plain.sku,
    dbId: plain.id,
    slug: plain.slug,
    name: plain.name,
    category: plain.category?.slug || "",
    categoryLabel: plain.category?.name || "",
    subcategory: plain.subcategory?.slug || "",
    subcategoryLabel: plain.subcategory?.name || "",
    price: pricing.price,
    ...(pricing.oldPrice !== null ? { oldPrice: pricing.oldPrice } : {}),
    ...(pricing.discountEndsAt ? { discountEndsAt: pricing.discountEndsAt } : {}),
    unit: plain.unit,
    producer: plain.producer,
    stock: Number(plain.stock || 0),
    image: plain.image || "",
    gallery: Array.isArray(plain.gallery) ? plain.gallery : [],
    files: serializeFiles(plain.files),
    ...(plain.badge ? { badge: plain.badge } : {}),
    description: plain.description || "",
    specs: plain.specs || {
      weight: plain.unit,
      origin: "Հայաստան",
      shelfLife: "",
      storage: "",
    },
    packOptions: filterCompatiblePackOptions(plain.unit, plain.packOptions),
    tags: Array.isArray(plain.tags) ? plain.tags : [],
    isPopular: Boolean(plain.isPopular),
    isFeatured: Boolean(plain.isFeatured),
    isNew: Boolean(plain.isNew),
    isTopSelling: Boolean(plain.isTopSelling),
    isTrending: Boolean(plain.isTrending),
    isDealOfTheDay: Boolean(activeDeal),
    ...(activeDeal
      ? { dealEndsAtHours: Number(activeDeal.endsAtOffsetHours || 24) }
      : {}),
    ...(plain.updatedAt ? { updatedAt: new Date(plain.updatedAt).toISOString() } : {}),
    isActive: Boolean(plain.isActive),
  };
}

function buildProductFileUrl(file) {
  if (!file?.name || !file?.ext) return null;
  const cleanExt = String(file.ext).startsWith(".") ? String(file.ext).slice(1) : file.ext;
  return `/images/products/large/${file.name}.${cleanExt}`;
}

function serializeProductCard(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  const files = serializeFiles(plain.files);
  const mainFile = files.find((f) => f.name_used === "product_img") || files[0];
  const mainUrl = buildProductFileUrl(mainFile) || plain.image || "";

  const rawGalleryFiles = files
    .filter((f) => f.name_used === "product_gallery")
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const gallerySource = rawGalleryFiles.length > 0 ? rawGalleryFiles : files;
  const fileGalleryUrls = gallerySource.map(buildProductFileUrl).filter(Boolean);
  const plainGallery = Array.isArray(plain.gallery) ? plain.gallery : [];
  const mergedGallery =
    fileGalleryUrls.length > 0
      ? mainUrl && !fileGalleryUrls.includes(mainUrl)
        ? [mainUrl, ...fileGalleryUrls]
        : fileGalleryUrls
      : plainGallery.length > 0
        ? plainGallery
        : mainUrl
          ? [mainUrl]
          : [];

  const pricing = resolveEffectivePricing(plain);
  return {
    id: plain.sku,
    dbId: plain.id,
    slug: plain.slug,
    name: plain.name,
    category: plain.category?.slug || "",
    categoryLabel: plain.category?.name || "",
    subcategory: plain.subcategory?.slug || "",
    subcategoryLabel: plain.subcategory?.name || "",
    price: pricing.price,
    ...(pricing.oldPrice !== null ? { oldPrice: pricing.oldPrice } : {}),
    ...(pricing.discountEndsAt ? { discountEndsAt: pricing.discountEndsAt } : {}),
    unit: plain.unit,
    producer: plain.producer,
    stock: Number(plain.stock || 0),
    image: mainUrl,
    gallery: mergedGallery,
    ...(plain.badge ? { badge: plain.badge } : {}),
    packOptions: filterCompatiblePackOptions(plain.unit, plain.packOptions),
    tags: Array.isArray(plain.tags) ? plain.tags : [],
    isPopular: Boolean(plain.isPopular),
    isFeatured: Boolean(plain.isFeatured),
    isNew: Boolean(plain.isNew),
    isTopSelling: Boolean(plain.isTopSelling),
    isTrending: Boolean(plain.isTrending),
    isActive: Boolean(plain.isActive),
    ...(plain.updatedAt ? { updatedAt: new Date(plain.updatedAt).toISOString() } : {}),
  };
}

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

function buildFulltextBooleanQuery(rawQuery) {
  const cleaned = String(rawQuery || "")
    .replace(/[+\-><()~*"@]+/g, " ")
    .trim();
  if (!cleaned) return null;
  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 6);
  if (tokens.length === 0) return null;
  // InnoDB ignores tokens shorter than innodb_ft_min_token_size (3), which makes
  // a required "+QA" match nothing. Fall back to LIKE for such queries.
  if (cleaned.split(/\s+/).some((t) => t.length > 0 && t.length < 3)) return null;
  return tokens.map((t) => `+${t}`).join(" ");
}

function buildDbQuery(
  query = {},
  { includeInactive = false, lookup = null, forceLikeSearch = false, dealProductIds = null } = {},
) {
  const { Op } = DB.Sequelize;
  const andClauses = [];
  const where = {};

  if (!includeInactive) {
    where.isActive = true;
  }

  const rawQueryStr =
    typeof query.q === "string"
      ? query.q
      : typeof query.query === "string"
        ? query.query
        : "";
  const normalizedQuery = sanitizeSearchQuery(rawQueryStr, {
    mode: "default",
    maxLength: 120,
  });

  const tagList = Array.isArray(query.tags)
    ? query.tags
    : typeof query.tags === "string"
      ? query.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

  const maxPrice =
    query.maxPrice !== undefined && query.maxPrice !== ""
      ? Number(query.maxPrice)
      : undefined;

  if (Number.isFinite(maxPrice)) {
    where.price = { [Op.lte]: maxPrice };
  }

  let categorySlug =
    query.category && query.category !== "all" ? String(query.category).trim() : "";
  if (query.tab === "featured") where.isFeatured = true;
  if (query.tab === "popular") where.isPopular = true;
  if (query.tab === "topSelling") where.isTopSelling = true;
  if (query.tab === "new") where.isNew = true;
  if (query.tab === "deal" && Array.isArray(dealProductIds)) {
    where.id = { [Op.in]: dealProductIds.length > 0 ? dealProductIds : [-1] };
  }
  if (query.tab === "deals") {
    andClauses.push({ oldPrice: { [Op.ne]: null } });
    andClauses.push(
      DB.Sequelize.where(
        DB.Sequelize.col("products.oldPrice"),
        Op.gt,
        DB.Sequelize.col("products.price"),
      ),
    );
    andClauses.push({
      [Op.or]: [
        { discountEndsAt: null },
        { discountEndsAt: { [Op.gt]: new Date() } },
      ],
    });
  }
  if (query.tab === "dairy") categorySlug = "dairy";
  if (query.tab === "fruits") categorySlug = "fruits";

  if (includeInactive) {
    if (query.status === "active") {
      where.isActive = true;
      where.stock = { [Op.gt]: 0 };
    } else if (query.status === "draft") {
      where.isActive = false;
    } else if (query.status === "out-of-stock") {
      where.isActive = true;
      where.stock = { [Op.lte]: 0 };
    } else if (query.status === "low-stock") {
      where.isActive = true;
      where.stock = { [Op.gt]: 0, [Op.lte]: 5 };
    }
  }

  const include = [];
  if (categorySlug) {
    const mappedCatId = lookup?.categoryIdBySlug?.get(categorySlug);
    if (mappedCatId) {
      where.categoryId = mappedCatId;
    } else if (lookup && lookup.categoryIdBySlug.size > 0) {
      return { empty: true };
    } else {
      include.push({
        model: Category,
        as: "category",
        attributes: [],
        where: { slug: categorySlug },
        required: true,
      });
    }
  }

  const subcategorySlug =
    typeof query.subcategory === "string" && query.subcategory.trim()
      ? query.subcategory.trim()
      : "";
  if (subcategorySlug === "none") {
    where.subcategoryId = null;
  } else if (subcategorySlug) {
    const mappedSubIds = lookup?.subcategoryIdsBySlug?.get(subcategorySlug);
    const mappedSubId = lookup?.subcategoryIdBySlug?.get(subcategorySlug);
    if (mappedSubIds && mappedSubIds.length > 1) {
      where.subcategoryId = { [Op.in]: mappedSubIds };
    } else if (mappedSubId) {
      where.subcategoryId = mappedSubId;
    } else if (lookup && lookup.subcategoryIdBySlug.size > 0) {
      return { empty: true };
    } else {
      include.push({
        model: Subcategory,
        as: "subcategory",
        attributes: [],
        where: { slug: subcategorySlug },
        required: true,
      });
    }
  }

  if (normalizedQuery) {
    const lowerQ = normalizedQuery.toLowerCase();
    const matchedCatIds = [];
    const matchedSubIds = [];
    for (const cat of lookup?.categories || []) {
      if (String(cat.name || "").toLowerCase().includes(lowerQ)) {
        matchedCatIds.push(Number(cat.dbId));
      }
      for (const sub of cat.subcategories || []) {
        if (String(sub.name || "").toLowerCase().includes(lowerQ)) {
          matchedSubIds.push(Number(sub.dbId));
        }
        for (const child of sub.subcategories || []) {
          if (String(child.name || "").toLowerCase().includes(lowerQ)) {
            matchedSubIds.push(Number(child.dbId));
          }
        }
      }
    }

    const ftQuery = !forceLikeSearch ? buildFulltextBooleanQuery(normalizedQuery) : null;
    if (ftQuery) {
      const ftExpr = DB.Sequelize.literal(
        `MATCH(\`products\`.\`name\`, \`products\`.\`producer\`, \`products\`.\`sku\`) AGAINST (${DB.con.escape(ftQuery)} IN BOOLEAN MODE)`,
      );
      if (matchedCatIds.length > 0 || matchedSubIds.length > 0) {
        // Defer OR union to two separate indexed queries in runPaginatedQuery so InnoDB uses FULLTEXT + B-Tree.
        return {
          where,
          andClauses,
          include,
          order: buildQueryOrder(query.sort, query.tab, normalizedQuery),
          empty: false,
          deferredSearchUnion: {
            ftExpr,
            matchedCatIds,
            matchedSubIds,
          },
          tagList,
        };
      }
      andClauses.push(ftExpr);
    } else {
      // Every word must match name/producer/sku (case-insensitive via collation).
      const words = normalizedQuery.split(" ").filter(Boolean).slice(0, 6);
      const wordClauses = words.map((w) => {
        const wp = escapeLikeSearch(w);
        return {
          [Op.or]: [
            { name: { [Op.like]: wp } },
            { producer: { [Op.like]: wp } },
            { sku: { [Op.like]: wp } },
          ],
        };
      });
      const orTerms = [{ [Op.and]: wordClauses }];
      if (matchedCatIds.length > 0) {
        orTerms.push({ categoryId: { [Op.in]: matchedCatIds } });
      }
      if (matchedSubIds.length > 0) {
        orTerms.push({ subcategoryId: { [Op.in]: matchedSubIds } });
      }
      andClauses.push({ [Op.or]: orTerms });
    }
  }

  for (const tag of tagList) {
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

  if (andClauses.length > 0) {
    where[Op.and] = andClauses;
  }

  const order = buildQueryOrder(query.sort, query.tab, normalizedQuery);

  return { where, include, order, empty: false };
}

function buildSearchRelevanceOrder(normalizedQuery) {
  if (!normalizedQuery) return null;
  const escapedPattern = DB.con.escape(escapeLikeSearch(normalizedQuery.toLowerCase()));
  return DB.Sequelize.literal(
    `CASE WHEN LOWER(\`products\`.\`name\`) LIKE ${escapedPattern} THEN 0 WHEN LOWER(\`products\`.\`producer\`) LIKE ${escapedPattern} OR LOWER(\`products\`.\`sku\`) LIKE ${escapedPattern} THEN 1 ELSE 2 END`,
  );
}

function buildSortOrder(sort, tab) {
  if (sort === "price-asc") {
    return [
      ["price", "ASC"],
      ["id", "ASC"],
    ];
  }
  if (sort === "price-desc") {
    return [
      ["price", "DESC"],
      ["id", "DESC"],
    ];
  }
  if (tab === "new") {
    return [
      ["createdAt", "DESC"],
      ["id", "DESC"],
    ];
  }
  return [
    ["isPopular", "DESC"],
    ["id", "DESC"],
  ];
}

function buildQueryOrder(sort, tab, normalizedQuery) {
  const baseOrder = buildSortOrder(sort, tab);
  if (normalizedQuery && sort !== "price-asc" && sort !== "price-desc") {
    const relevanceExpr = buildSearchRelevanceOrder(normalizedQuery);
    if (relevanceExpr) {
      return [[relevanceExpr, "ASC"], ...baseOrder];
    }
  }
  return baseOrder;
}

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

const MAX_PUBLIC_PAGE = 200;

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
      const dairyId = lookup.categoryIdBySlug.get("dairy");
      const fruitsId = lookup.categoryIdBySlug.get("fruits");
      const drinksId = lookup.categoryIdBySlug.get("drinks");

      const categoryQuery = (slug, mappedId, limit) => {
        if (mappedId) {
          return repo.findTopIds({
            where: { isActive: true, categoryId: mappedId },
            order: popularOrder,
            limit,
          });
        }
        return repo.findTopIds({
          where: { isActive: true },
          include: [{ model: Category, as: "category", attributes: [], where: { slug }, required: true }],
          order: popularOrder,
          limit,
        });
      };

      const recentOrder = [
        ["updatedAt", "DESC"],
        ["id", "DESC"],
      ];
      const [
        allIds,
        featuredIds,
        popularIds,
        newIds,
        dairyIds,
        fruitsIds,
        drinksIds,
        topSellingIds,
        trendingIds,
        activeDeals,
      ] = await Promise.all([
        repo.findTopIds({ where: { isActive: true }, order: popularOrder, limit: 10 }),
        repo.findTopIds({ where: { isActive: true, isFeatured: true }, order: recentOrder, limit: 10 }),
        repo.findTopIds({ where: { isActive: true, isPopular: true }, order: recentOrder, limit: 10 }),
        repo.findTopIds({ where: { isActive: true, isNew: true }, order: recentOrder, limit: 10 }),
        categoryQuery("dairy", dairyId, 10),
        categoryQuery("fruits", fruitsId, 10),
        categoryQuery("drinks", drinksId, 2),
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
      ]);

      const idSet = new Set();
      for (const group of [
        allIds,
        featuredIds,
        popularIds,
        newIds,
        dairyIds,
        fruitsIds,
        drinksIds,
        topSellingIds,
        trendingIds,
      ]) {
        for (const row of group) {
          if (row && row.id) idSet.add(row.id);
        }
      }
      for (const deal of activeDeals) {
        if (deal && deal.productId) idSet.add(deal.productId);
      }

      const uniqueIds = Array.from(idSet);
      const fullRows = await repo.findByIdsWithIncludes(uniqueIds);
      const serializer = slim ? serializeProductCard : serializeProduct;
      const products = fullRows.map(serializer).sort(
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

async function list(query = {}) {
  const includeInactive = query.includeInactive === "true" || query.includeInactive === true;
  return listPaginated(query, { includeInactive });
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

async function attachUploadedProductFiles(product, reqFiles, transaction) {
  if (!reqFiles) return;
  await product.reload({ include: [{ association: "files" }], transaction });

  if (reqFiles.product_img) {
    const imgFile = Array.isArray(reqFiles.product_img)
      ? reqFiles.product_img[0]
      : reqFiles.product_img;
    if (imgFile) {
      const img = await new Files(product, imgFile, { transaction }).replace("product_img");
      throwIfUploadFailed(img, "Նկար վերբեռնելու սխալ");
      await product.createFile(
        { ...img.table, row_id: product.id },
        { transaction },
      );
      await product.reload({ include: [{ association: "files" }], transaction });
    }
  }

  if (reqFiles.product_gallery) {
    const galleryFiles = Array.isArray(reqFiles.product_gallery)
      ? reqFiles.product_gallery
      : [reqFiles.product_gallery];
    const baseSort = (product.files || []).filter(
      (f) => f.name_used === "product_gallery",
    ).length;
    for (let i = 0; i < galleryFiles.length; i++) {
      const gFile = galleryFiles[i];
      if (!gFile) continue;
      const uploaded = await new Files(product, gFile, { transaction }).add("product_gallery");
      throwIfUploadFailed(uploaded, "Պատկերասրահի նկար վերբեռնելու սխալ");
      await product.createFile(
        { ...uploaded.table, row_id: product.id, sort: baseSort + i },
        { transaction },
      );
      await product.reload({ include: [{ association: "files" }], transaction });
    }
  }
}

async function create(body, reqFiles = null) {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  const sku = typeof body?.sku === "string" ? body.sku.trim() : typeof body?.id === "string" ? body.id.trim() : "";
  if (!name || !slug || !sku) {
    throw new AppError("Ապրանքի անվանումը, slug-ը և sku-ն պարտադիր են", 400);
  }
  const price = Number(body.price);
  if (!Number.isFinite(price) || price < 0 || price > 100_000_000) {
    throw new AppError("Անվավեր գին", 400);
  }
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
  if (packOptions.some((opt) => !arePacksCompatible(unit, opt))) {
    throw new AppError(
      "Փաթեթավորման տարբերակները պետք է համապատասխանեն ապրանքի չափման միավորին",
      400,
    );
  }
  const tags = validateProductStringArray(body.tags, {
    fieldName: "tags",
    maxItems: 30,
    maxItemLen: 60,
  });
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
        oldPrice: (() => {
          if (body.oldPrice === undefined || body.oldPrice === null || body.oldPrice === "") {
            return null;
          }
          const parsedOld = Number(body.oldPrice);
          if (!Number.isFinite(parsedOld) || parsedOld < 0 || parsedOld > 100_000_000) {
            throw new AppError("Անվավեր հին գին", 400);
          }
          return Math.round(parsedOld);
        })(),
        discountEndsAt:
          body.oldPrice !== undefined && body.oldPrice !== null && body.oldPrice !== ""
            ? parseDiscountEndsAt(body.discountEndsAt) ?? null
            : null,
        unit,
        producer: String(body.producer || "Plus-Minus").trim().slice(0, 150),
        stock,
        image: body.image ? String(body.image).trim().slice(0, 500) : null,
        gallery: sanitizeGalleryField(body.gallery),
        badge,
        description: sanitizeDescriptionHtml(body.description),
        specs,
        packOptions,
        tags,
        isPopular: Boolean(parseBool(body.isPopular)),
        isFeatured: Boolean(parseBool(body.isFeatured)),
        isNew: Boolean(parseBool(body.isNew)),
        isTopSelling: Boolean(parseBool(body.isTopSelling)),
        isTrending: Boolean(parseBool(body.isTrending)),
        isActive: parseBool(body.isActive) ?? true,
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
    await attachUploadedProductFiles(product, reqFiles, t);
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
    const nextPackOptions = validateProductStringArray(body.packOptions, {
      fieldName: "packOptions",
      maxItems: 20,
      maxItemLen: 100,
    });
    const effectiveUnit = payload.unit !== undefined ? payload.unit : product.unit;
    if (nextPackOptions.some((opt) => !arePacksCompatible(effectiveUnit, opt))) {
      throw new AppError(
        "Փաթեթավորման տարբերակները պետք է համապատասխանեն ապրանքի չափման միավորին",
        400,
      );
    }
    payload.packOptions = nextPackOptions;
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
          // BUG-11: never auto-fill quantities that are awaiting manual review.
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
    await attachUploadedProductFiles(product, reqFiles, t);
    if (body.isDealOfTheDay !== undefined) {
      await syncProductDeal(product, body, t);
    }
    await t.commit();
  });

  await invalidateProductCaches();
  const full = await repo.findById(product.id);
  return serializeProduct(full);
}

async function syncProductDeal(product, body, t) {
  const enabled = Boolean(parseBool(body.isDealOfTheDay));
  if (!enabled) {
    await Deal.update(
      { isActive: false },
      { where: { productId: product.id }, transaction: t },
    );
    await cache.del(DEALS_ALL_KEY);
    return;
  }

  await product.reload({ include: [{ association: "files" }], transaction: t });
  const imgFile = Array.isArray(product.files)
    ? product.files.find((f) => f.name_used === "product_img")
    : null;
  const resolvedImg = imgFile
    ? `/images/products/large/${imgFile.name}.${imgFile.ext}`
    : product.image || "";

  const rawHours = Number(body.dealEndsAtHours);
  const hours = Number.isFinite(rawHours) && rawHours >= 1 ? Math.min(720, Math.round(rawHours)) : 24;
  const endsAt = new Date(Date.now() + hours * 3600_000);
  const dealPrice = Number(product.price || 0);
  const dealOldPrice =
    product.oldPrice && Number(product.oldPrice) > dealPrice
      ? Number(product.oldPrice)
      : dealPrice;

  const existing = await Deal.findOne({
    where: { productId: product.id },
    transaction: t,
  });

  if (existing) {
    await existing.update(
      {
        name: product.name,
        producer: product.producer || "Plus-Minus",
        price: dealPrice,
        oldPrice: dealOldPrice,
        image: resolvedImg,
        endsAtOffsetHours: hours,
        endsAt,
        isActive: true,
      },
      { transaction: t },
    );
  } else {
    const maxSort = await Deal.max("sortControl", { transaction: t });
    await Deal.create(
      {
        code: `deal-${product.sku}`.slice(0, 64),
        productId: product.id,
        name: product.name,
        producer: product.producer || "Plus-Minus",
        price: dealPrice,
        oldPrice: dealOldPrice,
        image: resolvedImg,
        endsAtOffsetHours: hours,
        endsAt,
        isActive: true,
        sortControl: Number.isFinite(maxSort) ? maxSort + 1 : 1,
      },
      { transaction: t },
    );
  }
  await cache.del(DEALS_ALL_KEY);
}

async function updateStock(idOrSlug, stock) {
  const product = await repo.findByIdentifier(idOrSlug);
  if (!product) throw new AppError("Ապրանքը չի գտնվել", 404);
  const nextStock = parseStockValue(stock);
  await product.update({ stock: nextStock });
  await invalidateProductCaches();
  const full = await repo.findById(product.id);
  return serializeProduct(full);
}

async function remove(idOrSlug) {
  const product = await repo.findByIdentifier(idOrSlug);
  if (!product) throw new AppError("Ապրանքը չի գտնվել", 404);
  await runInTransaction(async (t) => {
    await File.destroy({
      where: { table_name: "products", row_id: product.id },
      individualHooks: true,
      transaction: t,
    });
    await repo.destroy(product, t);
    await t.commit();
  });
  await invalidateProductCaches();
  return true;
}

async function bulkRemove({ ids, all = false, filters = {} } = {}) {
  const { Op } = DB.Sequelize;
  let targetIds = [];
  if (all === true) {
    const lookup = await resolveCategoryLookup();
    let dealProductIds = null;
    if (filters?.tab === "deal") {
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
    const built = buildDbQuery(filters || {}, {
      includeInactive: true,
      lookup,
      forceLikeSearch: true,
      dealProductIds,
    });
    if (built.empty) {
      return { deletedCount: 0 };
    }
    const rows = await DB.models.Product.findAll({
      where: built.where,
      include: built.include,
      attributes: ["id"],
      subQuery: false,
      raw: true,
    });
    targetIds = Array.from(new Set(rows.map((r) => r.id)));
  } else {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError("Ընտրեք առնվազն մեկ ապրանք", 400);
    }
    targetIds = Array.from(
      new Set(
        ids
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id) && id > 0),
      ),
    );
  }

  if (targetIds.length === 0) {
    return { deletedCount: 0 };
  }

  const CHUNK_SIZE = 200;
  await runInTransaction(async (t) => {
    for (let i = 0; i < targetIds.length; i += CHUNK_SIZE) {
      const chunk = targetIds.slice(i, i + CHUNK_SIZE);
      await File.destroy({
        where: { table_name: "products", row_id: { [Op.in]: chunk } },
        individualHooks: true,
        transaction: t,
      });
      await DB.models.Product.destroy({
        where: { id: { [Op.in]: chunk } },
        transaction: t,
      });
    }
    await t.commit();
  });

  await invalidateProductCaches();
  return { deletedCount: targetIds.length };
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
  await invalidateProductCaches();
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
  serializeProduct,
  list,
  getHomeCatalog,
  getSitemapEntries,
  getByIdentifier,
  getByIdentifiers,
  create,
  update,
  updateStock,
  remove,
  bulkRemove,
  reorder,
};
