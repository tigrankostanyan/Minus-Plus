"use strict";

const DB = require("../utils/db");

const SCALE_INDEXES = [
  {
    table: "products",
    name: "idx_products_cat_popular",
    columns: "`isActive`, `deletedAt`, `categoryId`, `isPopular`, `reviewCount`, `id`",
  },
  {
    table: "products",
    name: "idx_products_subcat_popular",
    columns: "`isActive`, `deletedAt`, `subcategoryId`, `isPopular`, `reviewCount`, `id`",
  },
  {
    table: "products",
    name: "idx_products_active_price_id",
    columns: "`isActive`, `deletedAt`, `price`, `id`",
  },
  {
    table: "products",
    name: "idx_products_active_rating_id",
    columns: "`isActive`, `deletedAt`, `rating`, `reviewCount`, `id`",
  },
  {
    table: "products",
    name: "idx_products_active_featured",
    columns: "`isActive`, `deletedAt`, `isFeatured`, `isPopular`, `reviewCount`, `id`",
  },
  {
    table: "products",
    name: "idx_products_active_new",
    columns: "`isActive`, `deletedAt`, `isNew`, `isPopular`, `reviewCount`, `id`",
  },
  {
    table: "products",
    name: "idx_products_active_oldprice",
    columns: "`isActive`, `deletedAt`, `oldPrice`, `price`",
  },
];

const FULLTEXT_INDEX = {
  table: "products",
  name: "idx_products_ft_search",
  sql: "CREATE FULLTEXT INDEX `idx_products_ft_search` ON `products` (`name`, `producer`, `sku`) WITH PARSER ngram",
};

async function tableExists(con, tableName) {
  const [rows] = await con.query(
    `SELECT 1 FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
     LIMIT 1`,
    { replacements: [tableName] },
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function columnsExist(con, tableName, columnsSql) {
  const colNames = columnsSql
    .split(",")
    .map((c) => c.trim().replace(/`/g, ""))
    .filter(Boolean);
  if (colNames.length === 0) return false;
  const [rows] = await con.query(`SHOW COLUMNS FROM \`${tableName}\``);
  const existing = new Set(rows.map((r) => r.Field));
  return colNames.every((c) => existing.has(c));
}

async function indexExists(con, tableName, indexName) {
  const [rows] = await con.query(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?
     LIMIT 1`,
    { replacements: [tableName, indexName] },
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function ensureIndex(con, tableName, indexName, columnsSql) {
  if (!(await tableExists(con, tableName))) {
    return false;
  }
  if (!(await columnsExist(con, tableName, columnsSql))) {
    return false;
  }
  if (await indexExists(con, tableName, indexName)) {
    return false;
  }
  await con.query(`CREATE INDEX \`${indexName}\` ON \`${tableName}\` (${columnsSql})`);
  return true;
}

async function up(con = DB.con) {
  let created = 0;
  for (const idx of SCALE_INDEXES) {
    if (await ensureIndex(con, idx.table, idx.name, idx.columns)) {
      created++;
    }
  }
  if (!(await indexExists(con, FULLTEXT_INDEX.table, FULLTEXT_INDEX.name))) {
    await con.query(FULLTEXT_INDEX.sql);
    created++;
  }
  return created;
}

async function down(con = DB.con) {
  if (await indexExists(con, FULLTEXT_INDEX.table, FULLTEXT_INDEX.name)) {
    await con.query(`DROP INDEX \`${FULLTEXT_INDEX.name}\` ON \`${FULLTEXT_INDEX.table}\``);
  }
  for (const idx of SCALE_INDEXES) {
    if (await indexExists(con, idx.table, idx.name)) {
      await con.query(`DROP INDEX \`${idx.name}\` ON \`${idx.table}\``);
    }
  }
}

module.exports = { up, down, SCALE_INDEXES, FULLTEXT_INDEX };
