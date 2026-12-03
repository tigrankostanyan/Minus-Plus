"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../models");

async function getColumns(tableName) {
  const [rows] = await DB.con.query(`SHOW COLUMNS FROM \`${tableName}\``);
  return new Set(rows.map((r) => r.Field));
}

async function getIndexes(tableName) {
  const [rows] = await DB.con.query(`SHOW INDEX FROM \`${tableName}\``);
  return new Set(rows.map((r) => r.Key_name));
}

async function up() {
  const orderCols = await getColumns("orders");
  if (!orderCols.has("idempotencyKey")) {
    await DB.con.query("ALTER TABLE `orders` ADD COLUMN `idempotencyKey` VARCHAR(64) NULL");
  }
  if (!orderCols.has("trackingToken")) {
    await DB.con.query("ALTER TABLE `orders` ADD COLUMN `trackingToken` VARCHAR(64) NULL");
  }
  if (!orderCols.has("statusHistory")) {
    await DB.con.query("ALTER TABLE `orders` ADD COLUMN `statusHistory` JSON NULL");
  }
  if (!orderCols.has("deletedAt")) {
    await DB.con.query("ALTER TABLE `orders` ADD COLUMN `deletedAt` DATETIME NULL");
  }

  const orderIdx = await getIndexes("orders");
  if (!orderIdx.has("orders_idempotency_key_unique")) {
    await DB.con.query("CREATE UNIQUE INDEX `orders_idempotency_key_unique` ON `orders` (`idempotencyKey`)");
  }
  if (!orderIdx.has("orders_tracking_token_unique")) {
    await DB.con.query("CREATE UNIQUE INDEX `orders_tracking_token_unique` ON `orders` (`trackingToken`)");
  }
  if (!orderIdx.has("orders_deleted_at")) {
    await DB.con.query("CREATE INDEX `orders_deleted_at` ON `orders` (`deletedAt`)");
  }

  const productCols = await getColumns("products");
  if (!productCols.has("deletedAt")) {
    await DB.con.query("ALTER TABLE `products` ADD COLUMN `deletedAt` DATETIME NULL");
  }
  const productIdx = await getIndexes("products");
  if (!productIdx.has("products_deleted_at")) {
    await DB.con.query("CREATE INDEX `products_deleted_at` ON `products` (`deletedAt`)");
  }
}

async function down() {
  const orderIdx = await getIndexes("orders");
  for (const idx of ["orders_idempotency_key_unique", "orders_tracking_token_unique", "orders_deleted_at"]) {
    if (orderIdx.has(idx)) {
      await DB.con.query(`DROP INDEX \`${idx}\` ON \`orders\``);
    }
  }
  const orderCols = await getColumns("orders");
  for (const col of ["idempotencyKey", "trackingToken", "statusHistory", "deletedAt"]) {
    if (orderCols.has(col)) {
      await DB.con.query(`ALTER TABLE \`orders\` DROP COLUMN \`${col}\``);
    }
  }

  const productIdx = await getIndexes("products");
  if (productIdx.has("products_deleted_at")) {
    await DB.con.query("DROP INDEX `products_deleted_at` ON `products`");
  }
  const productCols = await getColumns("products");
  if (productCols.has("deletedAt")) {
    await DB.con.query("ALTER TABLE `products` DROP COLUMN `deletedAt`");
  }
}

if (require.main === module) {
  const action = process.argv[2] === "down" ? down : up;
  action()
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
