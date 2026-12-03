"use strict";

const DB = require("../utils/db");

const PERFORMANCE_INDEXES = [
  {
    table: "products",
    name: "idx_products_active_popular",
    columns: "`isActive`, `deletedAt`, `isPopular`, `reviewCount`, `id`",
  },
  {
    table: "products",
    name: "idx_products_active_cat_price",
    columns: "`isActive`, `deletedAt`, `categoryId`, `price`",
  },
  {
    table: "products",
    name: "idx_products_active_subcat",
    columns: "`isActive`, `deletedAt`, `subcategoryId`",
  },
  {
    table: "products",
    name: "idx_products_active_price",
    columns: "`isActive`, `deletedAt`, `price`",
  },
  {
    table: "products",
    name: "idx_products_active_rating",
    columns: "`isActive`, `deletedAt`, `rating`, `reviewCount`",
  },
  {
    table: "reviews",
    name: "idx_reviews_product_date",
    columns: "`product_id`, `date`, `id`",
  },
];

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
  for (const idx of PERFORMANCE_INDEXES) {
    if (await ensureIndex(con, idx.table, idx.name, idx.columns)) {
      created++;
    }
  }
  return created;
}

async function down(con = DB.con) {
  for (const idx of PERFORMANCE_INDEXES) {
    if (await indexExists(con, idx.table, idx.name)) {
      await con.query(`DROP INDEX \`${idx.name}\` ON \`${idx.table}\``);
    }
  }
}

module.exports = { up, down, PERFORMANCE_INDEXES };
