"use strict";

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../utils/db");
const pii = require("../lib/piiCrypto");

const SEARCH_TOKENS_TABLE = "order_search_tokens";
const IDX_DELETED_CREATED_ID = "idx_orders_deleted_created_id";
const IDX_DELETED_SEARCH_VER_ID = "idx_orders_deleted_search_ver_id";

async function tableExists(con, tableName) {
  const [rows] = await con.query(
    `SELECT 1 FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
     LIMIT 1`,
    { replacements: [tableName] },
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function columnExists(con, tableName, columnName) {
  const [rows] = await con.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
     LIMIT 1`,
    { replacements: [tableName, columnName] },
  );
  return Array.isArray(rows) && rows.length > 0;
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

async function insertTokenPairs(con, pairs, chunkSize = 500) {
  if (!Array.isArray(pairs) || pairs.length === 0) return;
  for (let i = 0; i < pairs.length; i += chunkSize) {
    const slice = pairs.slice(i, i + chunkSize);
    const placeholders = slice.map(() => "(?, ?)").join(", ");
    const replacements = [];
    for (const [tokenHash, orderId] of slice) {
      replacements.push(tokenHash, orderId);
    }
    await con.query(
      `INSERT IGNORE INTO \`${SEARCH_TOKENS_TABLE}\` (\`tokenHash\`, \`orderId\`) VALUES ${placeholders}`,
      { replacements },
    );
  }
}

async function backfillOrderSearchTokens(con = DB.con, batchSize = 200) {
  if (!pii.isPiiEncryptionEnabled()) return 0;
  if (!(await tableExists(con, "orders")) || !(await tableExists(con, SEARCH_TOKENS_TABLE))) {
    return 0;
  }
  const safeBatchSize = Math.max(1, Math.min(1000, Math.floor(Number(batchSize) || 200)));
  let lastId = 0;
  let processed = 0;

  while (true) {
    const [rows] = await con.query(
      `SELECT id, orderNumber, customerName, phone, address, deliveryDistrict, locationResolvedAddress
       FROM \`orders\`
       WHERE id > ? AND searchTokenVersion = 0
       ORDER BY id ASC
       LIMIT ${safeBatchSize}`,
      { replacements: [lastId] },
    );
    if (!Array.isArray(rows) || rows.length === 0) break;

    const pairs = [];
    const ids = [];
    for (const row of rows) {
      lastId = row.id;
      ids.push(row.id);
      const tokens = pii.extractOrderSearchTokens(row);
      for (const tokenHash of tokens) {
        pairs.push([tokenHash, row.id]);
      }
    }

    if (pairs.length > 0) {
      await insertTokenPairs(con, pairs);
    }
    if (ids.length > 0) {
      const idPlaceholders = ids.map(() => "?").join(", ");
      await con.query(
        `UPDATE \`orders\` SET \`searchTokenVersion\` = 1 WHERE \`id\` IN (${idPlaceholders})`,
        { replacements: ids },
      );
      processed += ids.length;
    }

    if (rows.length < safeBatchSize) break;
  }

  return processed;
}

async function up(con = DB.con) {
  if (!(await tableExists(con, "orders"))) return;

  if (!(await columnExists(con, "orders", "searchTokenVersion"))) {
    await con.query(
      "ALTER TABLE `orders` ADD COLUMN `searchTokenVersion` TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER `phoneBlindIndex`",
    );
  }

  if (!(await indexExists(con, "orders", IDX_DELETED_CREATED_ID))) {
    await con.query(
      `CREATE INDEX \`${IDX_DELETED_CREATED_ID}\` ON \`orders\` (\`deletedAt\`, \`createdAt\`, \`id\`)`,
    );
  }

  if (!(await indexExists(con, "orders", IDX_DELETED_SEARCH_VER_ID))) {
    await con.query(
      `CREATE INDEX \`${IDX_DELETED_SEARCH_VER_ID}\` ON \`orders\` (\`deletedAt\`, \`searchTokenVersion\`, \`id\`)`,
    );
  }

  await con.query(`
    CREATE TABLE IF NOT EXISTS \`${SEARCH_TOKENS_TABLE}\` (
      \`tokenHash\` SMALLINT UNSIGNED NOT NULL,
      \`orderId\` INT NOT NULL,
      PRIMARY KEY (\`tokenHash\`, \`orderId\`),
      KEY \`idx_order_search_tokens_order_id\` (\`orderId\`),
      CONSTRAINT \`fk_order_search_tokens_order\`
        FOREIGN KEY (\`orderId\`) REFERENCES \`orders\` (\`id\`)
        ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await backfillOrderSearchTokens(con);
}

async function down(con = DB.con) {
  if (await tableExists(con, SEARCH_TOKENS_TABLE)) {
    await con.query(`DROP TABLE IF EXISTS \`${SEARCH_TOKENS_TABLE}\``);
  }
  if (await tableExists(con, "orders")) {
    if (await indexExists(con, "orders", IDX_DELETED_SEARCH_VER_ID)) {
      await con.query(`DROP INDEX \`${IDX_DELETED_SEARCH_VER_ID}\` ON \`orders\``);
    }
    if (await indexExists(con, "orders", IDX_DELETED_CREATED_ID)) {
      await con.query(`DROP INDEX \`${IDX_DELETED_CREATED_ID}\` ON \`orders\``);
    }
    if (await columnExists(con, "orders", "searchTokenVersion")) {
      await con.query("ALTER TABLE `orders` DROP COLUMN `searchTokenVersion`");
    }
  }
}

if (require.main === module) {
  const action = process.argv[2] === "down" ? down : up;
  action(DB.con)
    .then(async () => {
      console.log(`Migration ${process.argv[2] === "down" ? "down" : "up"} completed.`);
      await DB.con.close();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Migration failed:", err);
      await DB.con.close().catch(() => {});
      process.exit(1);
    });
}

module.exports = {
  up,
  down,
  backfillOrderSearchTokens,
  SEARCH_TOKENS_TABLE,
};
