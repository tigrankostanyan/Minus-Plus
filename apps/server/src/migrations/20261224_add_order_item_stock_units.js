"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../utils/db");
const { computeLegacyOrderItemStockUnits } = require("../utils/packPrice");

async function getColumnsInfo(con, tableName) {
  const [rows] = await con.query(`SHOW COLUMNS FROM \`${tableName}\``);
  return new Map((rows || []).map((r) => [r.Field, r]));
}

async function backfillOrderItemStockUnits(con = DB.con, batchSize = 200) {
  let lastId = 0;
  let updatedCount = 0;
  const safeBatchSize = Math.max(1, Math.min(1000, Math.floor(Number(batchSize) || 200)));

  while (true) {
    const [rows] = await con.query(
      `SELECT oi.id, oi.productId, oi.quantity, oi.selectedPack, oi.stockUnits,
              p.id AS productExistsId, p.unit AS productUnit, p.packOptions AS productPackOptions
       FROM \`order_items\` oi
       LEFT JOIN \`products\` p ON p.id = oi.productId
       WHERE oi.id > ? AND oi.stockUnits IS NULL
       ORDER BY oi.id ASC
       LIMIT ${safeBatchSize}`,
      { replacements: [lastId] },
    );
    if (!Array.isArray(rows) || rows.length === 0) break;

    for (const row of rows) {
      lastId = row.id;
      const product =
        row.productExistsId !== null && row.productExistsId !== undefined
          ? { unit: row.productUnit, packOptions: row.productPackOptions }
          : null;
      const units = computeLegacyOrderItemStockUnits(
        {
          quantity: row.quantity,
          selectedPack: row.selectedPack,
          stockUnits: row.stockUnits,
        },
        product,
      );
      if (units > 0) {
        await con.query(
          "UPDATE `order_items` SET `stockUnits` = ? WHERE `id` = ? AND `stockUnits` IS NULL",
          { replacements: [units, row.id] },
        );
        updatedCount += 1;
      }
    }

    if (rows.length < safeBatchSize) break;
  }

  return updatedCount;
}

async function up(con = DB.con) {
  const cols = await getColumnsInfo(con, "order_items");
  if (!cols.has("stockUnits")) {
    await con.query(
      "ALTER TABLE `order_items` ADD COLUMN `stockUnits` INT NULL AFTER `quantity`",
    );
  }
  await backfillOrderItemStockUnits(con);
}

async function down(con = DB.con) {
  const cols = await getColumnsInfo(con, "order_items");
  if (cols.has("stockUnits")) {
    await con.query("ALTER TABLE `order_items` DROP COLUMN `stockUnits`");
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

module.exports = { up, down, backfillOrderItemStockUnits };
