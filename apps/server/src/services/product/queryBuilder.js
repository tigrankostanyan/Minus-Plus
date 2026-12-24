const { escapeLikeSearch } = require("../../utils/sqlEscape");
const { sanitizeSearchQuery } = require("../../utils/searchSanitize");
const DB = require("../../models");
const { Category, Subcategory } = DB.models;
const { buildFulltextBooleanQuery, buildQueryOrder } = require("./queryOrder");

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
    if (maxPrice <= 0) {
      return { empty: true };
    }
    const now = new Date();
    // Match resolveEffectivePricing: only valid selling prices (> 0 and <= maxPrice) qualify.
    andClauses.push({
      [Op.or]: [
        {
          price: { [Op.gt]: 0, [Op.lte]: maxPrice },
          [Op.or]: [
            { discountEndsAt: null },
            { discountEndsAt: { [Op.gt]: now } },
            { oldPrice: null },
            DB.Sequelize.where(
              DB.Sequelize.col("products.oldPrice"),
              Op.lte,
              DB.Sequelize.col("products.price"),
            ),
          ],
        },
        {
          discountEndsAt: { [Op.lte]: now },
          oldPrice: { [Op.gt]: 0, [Op.lte]: maxPrice },
          [Op.and]: [
            DB.Sequelize.where(
              DB.Sequelize.col("products.oldPrice"),
              Op.gt,
              DB.Sequelize.col("products.price"),
            ),
          ],
        },
      ],
    });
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
    andClauses.push({ price: { [Op.gt]: 0 } });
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

module.exports = {
  buildDbQuery,
};
