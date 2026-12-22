const DB = require("../../models");

const ORDER_SEARCH_ATTRIBUTES = [
  "id",
  "orderNumber",
  "customerName",
  "phone",
  "address",
  "deliveryDistrict",
  "locationResolvedAddress",
  "createdAt",
];

function buildSqlFilterClause(filters = {}, alias = "o") {
  const clauses = [];
  const replacements = [];
  if (typeof filters.status === "string" && filters.status) {
    clauses.push(`${alias}.\`status\` = ?`);
    replacements.push(filters.status);
  }
  if (typeof filters.paymentMethod === "string" && filters.paymentMethod) {
    clauses.push(`${alias}.\`paymentMethod\` = ?`);
    replacements.push(filters.paymentMethod);
  }
  if (typeof filters.paymentStatus === "string" && filters.paymentStatus) {
    clauses.push(`${alias}.\`paymentStatus\` = ?`);
    replacements.push(filters.paymentStatus);
  }
  return {
    sql: clauses.length > 0 ? ` AND ${clauses.join(" AND ")}` : "",
    replacements,
  };
}

function normalizeTokenHashes(rawHashes) {
  return Array.from(
    new Set(
      (rawHashes || [])
        .map((h) => Number(h))
        .filter((h) => Number.isInteger(h) && h >= 0 && h <= 65535),
    ),
  );
}

function buildTokenExistsClause(rawHashes, prefix) {
  const hashes = normalizeTokenHashes(rawHashes);
  if (hashes.length === 0) return null;
  const joins = [];
  const replacements = [];
  for (let i = 1; i < hashes.length; i++) {
    joins.push(
      `INNER JOIN \`order_search_tokens\` ${prefix}${i} ON ${prefix}${i}.\`orderId\` = ${prefix}0.\`orderId\` AND ${prefix}${i}.\`tokenHash\` = ?`,
    );
    replacements.push(hashes[i]);
  }
  replacements.push(hashes[0]);
  return {
    sql: `EXISTS (
      SELECT 1 FROM \`order_search_tokens\` ${prefix}0
      ${joins.join("\n      ")}
      WHERE ${prefix}0.\`orderId\` = o.\`id\` AND ${prefix}0.\`tokenHash\` = ?
    )`,
    replacements,
  };
}

async function syncOrderSearchTokens(orderId, tokenHashes, transaction = null) {
  const numericOrderId = Number(orderId);
  if (!Number.isInteger(numericOrderId) || numericOrderId <= 0) return;
  if (!Array.isArray(tokenHashes) || tokenHashes.length === 0) return;

  const uniqueHashes = normalizeTokenHashes(tokenHashes);
  if (uniqueHashes.length === 0) return;

  const CHUNK_SIZE = 500;
  for (let i = 0; i < uniqueHashes.length; i += CHUNK_SIZE) {
    const slice = uniqueHashes.slice(i, i + CHUNK_SIZE);
    const placeholders = slice.map(() => "(?, ?)").join(", ");
    const replacements = [];
    for (const tokenHash of slice) {
      replacements.push(tokenHash, numericOrderId);
    }
    await DB.con.query(
      `INSERT IGNORE INTO \`order_search_tokens\` (\`tokenHash\`, \`orderId\`) VALUES ${placeholders}`,
      { replacements, ...(transaction ? { transaction } : {}) },
    );
  }
}

async function hasUnindexedOrders(filters = {}) {
  const { sql: extraSql, replacements } = buildSqlFilterClause(filters, "o");
  const [rows] = await DB.con.query(
    `SELECT 1 FROM \`orders\` o
     WHERE o.\`deletedAt\` IS NULL
       AND o.\`searchTokenVersion\` = 0${extraSql}
     LIMIT 1`,
    { replacements },
  );
  return Array.isArray(rows) && rows.length > 0;
}

module.exports = {
  ORDER_SEARCH_ATTRIBUTES,
  buildSqlFilterClause,
  normalizeTokenHashes,
  buildTokenExistsClause,
  syncOrderSearchTokens,
  hasUnindexedOrders,
};
