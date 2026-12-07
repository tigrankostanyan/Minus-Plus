"use strict";

const DB = require("../utils/db");

const TABLE_NAME = "products";
const INDEX_NAME = "idx_products_ft_search";

async function getTableDDL(con) {
  const [rows] = await con.query(`SHOW CREATE TABLE \`${TABLE_NAME}\``);
  const first = Array.isArray(rows) ? rows[0] : rows;
  if (!first || typeof first !== "object") return "";
  return first["Create Table"] || first["CREATE TABLE"] || Object.values(first)[1] || "";
}

async function hasNgramParser(con) {
  const ddl = await getTableDDL(con);
  return ddl.includes(INDEX_NAME) && /WITH\s+PARSER\s+`?ngram`?/i.test(ddl);
}

async function hasFulltextIndex(con) {
  const [rows] = await con.query(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?
     LIMIT 1`,
    { replacements: [TABLE_NAME, INDEX_NAME] },
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function up(con = DB.con) {
  const exists = await hasFulltextIndex(con);
  const usesNgram = exists && (await hasNgramParser(con));

  if (usesNgram) {
    // Recreate index in two separate statements (MySQL 8 may optimize single-statement
    // DROP+ADD of the same index name/columns and retain WITH PARSER ngram).
    // Does not modify or delete any rows in `products`.
    await con.query(`DROP INDEX \`${INDEX_NAME}\` ON \`${TABLE_NAME}\``);
    await con.query(
      `CREATE FULLTEXT INDEX \`${INDEX_NAME}\` ON \`${TABLE_NAME}\` (\`name\`, \`producer\`, \`sku\`)`,
    );
  } else if (!exists) {
    await con.query(
      `CREATE FULLTEXT INDEX \`${INDEX_NAME}\` ON \`${TABLE_NAME}\` (\`name\`, \`producer\`, \`sku\`)`,
    );
  }

  // Ensure database default collation is MariaDB-compatible (utf8mb4_unicode_ci instead of utf8mb4_0900_ai_ci).
  const [dbRows] = await con.query("SELECT DATABASE() AS dbName");
  const dbName = dbRows?.[0]?.dbName;
  if (dbName) {
    await con.query(
      `ALTER DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  }
}

async function down() {
  // No-op: standard FULLTEXT index is compatible with both MySQL and MariaDB.
}

module.exports = { up, down };
