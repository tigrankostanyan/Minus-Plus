const { escapeLikeSearch } = require("../../utils/sqlEscape");
const DB = require("../../models");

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
  // InnoDB ignores tokens < 3 chars (innodb_ft_min_token_size); fall back to LIKE.
  if (cleaned.split(/\s+/).some((t) => t.length > 0 && t.length < 3)) return null;
  return tokens.map((t) => `+${t}`).join(" ");
}

function buildSearchRelevanceOrder(normalizedQuery) {
  if (!normalizedQuery) return null;
  const escapedPattern = DB.con.escape(escapeLikeSearch(normalizedQuery.toLowerCase()));
  return DB.Sequelize.literal(
    `CASE WHEN LOWER(\`products\`.\`name\`) LIKE ${escapedPattern} THEN 0 WHEN LOWER(\`products\`.\`producer\`) LIKE ${escapedPattern} OR LOWER(\`products\`.\`sku\`) LIKE ${escapedPattern} THEN 1 ELSE 2 END`,
  );
}

const EFFECTIVE_PRICE_SQL =
  "(CASE WHEN `products`.`discountEndsAt` IS NOT NULL AND `products`.`discountEndsAt` <= NOW() AND `products`.`oldPrice` IS NOT NULL AND `products`.`oldPrice` > `products`.`price` THEN `products`.`oldPrice` ELSE `products`.`price` END)";

function buildSortOrder(sort, tab) {
  // Unpriced products (effective price <= 0) always sort after priced ones.
  const unpricedLast = DB.Sequelize.literal(`(${EFFECTIVE_PRICE_SQL} <= 0)`);
  const effectivePriceExpr = DB.Sequelize.literal(EFFECTIVE_PRICE_SQL);
  if (sort === "price-asc") {
    return [
      [unpricedLast, "ASC"],
      [effectivePriceExpr, "ASC"],
      ["id", "ASC"],
    ];
  }
  if (sort === "price-desc") {
    return [
      [unpricedLast, "ASC"],
      [effectivePriceExpr, "DESC"],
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

module.exports = {
  buildFulltextBooleanQuery,
  buildSearchRelevanceOrder,
  buildSortOrder,
  buildQueryOrder,
};
