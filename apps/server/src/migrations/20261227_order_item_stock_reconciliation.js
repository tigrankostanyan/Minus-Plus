"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../utils/db");
const { classifyLegacyOrderItemStockUnits } = require("../utils/packPrice");

// BUG-11: migration 20261224/20261225 backfilled stockUnits from the *current* product
// packaging. Rows whose packaging changed before that cannot be trusted silently, so they
// are re-classified: verified (kept) or needs_review (stockUnits cleared, estimate kept,
// restoration blocked until an admin resolves it).
const BACKFILL_MIGRATION = "20261225_backfill_order_item_stock_units.js";

async function hasColumn(con, table, column) {
  const [rows] = await con.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    { replacements: [table, column] },
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function backfilledBefore(con) {
  try {
    const [rows] = await con.query(
      "SELECT MIN(`executedAt`) AS at FROM `SequelizeMeta` WHERE `name` IN (?, ?)",
      { replacements: ["20261224_add_order_item_stock_units.js", BACKFILL_MIGRATION] },
    );
    return rows?.[0]?.at || null;
  } catch {
    return null;
  }
}

async function reconcile(con = DB.con, batchSize = 200) {
  const cutoff = (await backfilledBefore(con)) || new Date();
  let lastId = 0;
  const stats = { verified: 0, needsReview: 0, notApplicable: 0 };
  while (true) {
    // Legacy rows = created before the stockUnits migration (stored value was backfilled)
    // and never reviewed yet.
    const [rows] = await con.query(
      `SELECT oi.id, oi.productId, oi.quantity, oi.selectedPack, oi.unitPrice, oi.createdAt,
              p.id AS pid, p.unit, p.packOptions, p.price, p.updatedAt AS productUpdatedAt
       FROM \`order_items\` oi
       LEFT JOIN \`products\` p ON p.id = oi.productId
       WHERE oi.id > ? AND oi.stockUnitsStatus IS NULL AND oi.createdAt < ?
       ORDER BY oi.id ASC LIMIT ${Math.max(1, Math.min(1000, Number(batchSize) || 200))}`,
      { replacements: [lastId, cutoff] },
    );
    if (!rows.length) break;
    for (const row of rows) {
      lastId = row.id;
      if (row.productId === null || row.productId === undefined) {
        // Item was never linked to a product (or the link was already cleared): stock
        // restoration skips it, so there is nothing to reconcile.
        await con.query(
          "UPDATE `order_items` SET `stockUnitsStatus`='not_applicable' WHERE `id`=?",
          { replacements: [row.id] },
        );
        stats.notApplicable += 1;
        continue;
      }
      const product = row.pid
        ? { unit: row.unit, packOptions: row.packOptions, price: row.price, updatedAt: row.productUpdatedAt }
        : null;
      const r = classifyLegacyOrderItemStockUnits(row, product);
      if (r.status === "verified") {
        await con.query(
          "UPDATE `order_items` SET `stockUnitsStatus`='verified', `stockUnits`=COALESCE(`stockUnits`, ?) WHERE `id`=?",
          { replacements: [r.units, row.id] },
        );
        stats.verified += 1;
      } else {
        await con.query(
          "UPDATE `order_items` SET `stockUnitsStatus`='needs_review', `stockUnitsEstimate`=?, `stockUnitsReviewReason`=?, `stockUnits`=NULL WHERE `id`=?",
          { replacements: [r.units || null, r.reason, row.id] },
        );
        stats.needsReview += 1;
      }
    }
    if (rows.length < batchSize) break;
  }
  return stats;
}

async function up(con = DB.con) {
  if (!(await hasColumn(con, "order_items", "stockUnitsStatus"))) {
    await con.query(
      "ALTER TABLE `order_items` ADD COLUMN `stockUnitsStatus` VARCHAR(16) NULL, ADD COLUMN `stockUnitsEstimate` INT NULL, ADD COLUMN `stockUnitsReviewReason` VARCHAR(64) NULL, ADD INDEX `idx_order_items_stock_status` (`stockUnitsStatus`)",
    );
  }
  return reconcile(con);
}

async function down(con = DB.con) {
  if (await hasColumn(con, "order_items", "stockUnitsStatus")) {
    // Restore the pre-migration (estimated) values so rollback is lossless.
    await con.query(
      "UPDATE `order_items` SET `stockUnits` = `stockUnitsEstimate` WHERE `stockUnitsStatus` = 'needs_review' AND `stockUnits` IS NULL",
    );
    await con.query(
      "ALTER TABLE `order_items` DROP INDEX `idx_order_items_stock_status`, DROP COLUMN `stockUnitsStatus`, DROP COLUMN `stockUnitsEstimate`, DROP COLUMN `stockUnitsReviewReason`",
    );
  }
}

if (require.main === module) {
  const action = process.argv[2] === "down" ? down : up;
  action(DB.con)
    .then(async () => { console.log("Migration done."); await DB.con.close(); process.exit(0); })
    .catch(async (e) => { console.error("Migration failed:", e); await DB.con.close().catch(() => {}); process.exit(1); });
}

module.exports = { up, down, reconcile };
