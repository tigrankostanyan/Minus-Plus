"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../utils/db");
const { backfillOrderItemStockUnits } = require("./20261224_add_order_item_stock_units");

async function getColumnsInfo(con, tableName) {
  const [rows] = await con.query(`SHOW COLUMNS FROM \`${tableName}\``);
  return new Map((rows || []).map((r) => [r.Field, r]));
}

async function up(con = DB.con) {
  const cols = await getColumnsInfo(con, "order_items");
  if (!cols.has("stockUnits")) {
    await con.query(
      "ALTER TABLE `order_items` ADD COLUMN `stockUnits` INT NULL AFTER `quantity`",
    );
  }
  return backfillOrderItemStockUnits(con);
}

async function down() {
  // Intentional non-destructive no-op: backfilled stockUnits values remain valid.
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

module.exports = { up, down };
