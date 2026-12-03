"use strict";

const DB = require("../utils/db");

/**
 * Drops redundant duplicate indexes created by historical Sequelize `sync({ alter: true })` runs
 * (e.g., `slug_2`..`slug_7`, `code_2`..`code_7`, and non-unique indexes shadowed by a UNIQUE index
 * on the exact same column list). Keeps one canonical index per (table, column list).
 */
async function findRedundantIndexes(con = DB.con) {
  const [rows] = await con.query(`
    SELECT
      TABLE_NAME AS tableName,
      INDEX_NAME AS indexName,
      NON_UNIQUE AS nonUnique,
      GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX SEPARATOR ',') AS cols
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND INDEX_NAME != 'PRIMARY'
    GROUP BY TABLE_NAME, INDEX_NAME, NON_UNIQUE
    ORDER BY TABLE_NAME, cols, NON_UNIQUE ASC, INDEX_NAME ASC
  `);

  const groups = new Map();
  for (const row of rows) {
    const key = `${row.tableName}|${row.cols}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }

  const toDrop = [];
  for (const list of groups.values()) {
    if (list.length <= 1) continue;
    // Prefer UNIQUE (nonUnique === 0), then non-numbered name, then shortest name.
    const sorted = list.slice().sort((a, b) => {
      if (a.nonUnique !== b.nonUnique) return a.nonUnique - b.nonUnique;
      const aNum = /_\d+$/.test(a.indexName) ? 1 : 0;
      const bNum = /_\d+$/.test(b.indexName) ? 1 : 0;
      if (aNum !== bNum) return aNum - bNum;
      return a.indexName.length - b.indexName.length || a.indexName.localeCompare(b.indexName);
    });
    // Keep sorted[0], drop the rest.
    for (const dup of sorted.slice(1)) {
      toDrop.push({ tableName: dup.tableName, indexName: dup.indexName });
    }
  }
  return toDrop;
}

async function up(con = DB.con) {
  const toDrop = await findRedundantIndexes(con);
  for (const { tableName, indexName } of toDrop) {
    await con.query(`DROP INDEX \`${indexName}\` ON \`${tableName}\``);
  }
  return toDrop.length;
}

async function down() {
  // Intentionally a no-op: canonical indexes remain in place; recreating redundant
  // Sequelize-generated `_2.._7` duplicate indexes is undesirable. Full schema
  // recovery is available via the pre-migration mysqldump backup.
}

module.exports = { up, down, findRedundantIndexes };
