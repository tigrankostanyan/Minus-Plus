"use strict";

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../utils/db");

async function tableExists(con, tableName) {
  const [rows] = await con.query(
    `SELECT 1 FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
     LIMIT 1`,
    { replacements: [tableName] },
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function getColumns(con, tableName) {
  const [rows] = await con.query(`SHOW COLUMNS FROM \`${tableName}\``);
  return new Set(rows.map((r) => r.Field));
}

async function getIndexes(con, tableName) {
  const [rows] = await con.query(`SHOW INDEX FROM \`${tableName}\``);
  return new Set(rows.map((r) => r.Key_name));
}

async function up(con = DB.con) {
  if (await tableExists(con, "orders")) {
    const orderCols = await getColumns(con, "orders");
    if (!orderCols.has("reviewStatus")) {
      await con.query(
        "ALTER TABLE `orders` ADD COLUMN `reviewStatus` ENUM('pending', 'completed') NOT NULL DEFAULT 'pending'",
      );
    }
    if (!orderCols.has("reviewedAt")) {
      await con.query("ALTER TABLE `orders` ADD COLUMN `reviewedAt` DATETIME NULL");
    }
    if (!orderCols.has("reviewSmsSentAt")) {
      await con.query("ALTER TABLE `orders` ADD COLUMN `reviewSmsSentAt` DATETIME NULL");
    }

    const orderIdx = await getIndexes(con, "orders");
    if (!orderIdx.has("orders_review_status")) {
      await con.query("CREATE INDEX `orders_review_status` ON `orders` (`reviewStatus`)");
    }
  }

  if (await tableExists(con, "reviews")) {
    const reviewCols = await getColumns(con, "reviews");
    if (!reviewCols.has("order_id")) {
      await con.query("ALTER TABLE `reviews` ADD COLUMN `order_id` INT NULL");
    }
    if (!reviewCols.has("order_code")) {
      await con.query("ALTER TABLE `reviews` ADD COLUMN `order_code` VARCHAR(32) NULL");
    }

    const reviewIdx = await getIndexes(con, "reviews");
    if (!reviewIdx.has("reviews_order_id")) {
      await con.query("CREATE INDEX `reviews_order_id` ON `reviews` (`order_id`)");
    }
    if (!reviewIdx.has("reviews_order_id_product_id")) {
      await con.query(
        "CREATE UNIQUE INDEX `reviews_order_id_product_id` ON `reviews` (`order_id`, `product_id`)",
      );
    }
  }
}

async function down(con = DB.con) {
  if (await tableExists(con, "reviews")) {
    const reviewIdx = await getIndexes(con, "reviews");
    for (const idx of ["reviews_order_id_product_id", "reviews_order_id"]) {
      if (reviewIdx.has(idx)) {
        await con.query(`DROP INDEX \`${idx}\` ON \`reviews\``);
      }
    }
    const reviewCols = await getColumns(con, "reviews");
    for (const col of ["order_code", "order_id"]) {
      if (reviewCols.has(col)) {
        await con.query(`ALTER TABLE \`reviews\` DROP COLUMN \`${col}\``);
      }
    }
  }

  if (await tableExists(con, "orders")) {
    const orderIdx = await getIndexes(con, "orders");
    if (orderIdx.has("orders_review_status")) {
      await con.query("DROP INDEX `orders_review_status` ON `orders`");
    }
    const orderCols = await getColumns(con, "orders");
    for (const col of ["reviewSmsSentAt", "reviewedAt", "reviewStatus"]) {
      if (orderCols.has(col)) {
        await con.query(`ALTER TABLE \`orders\` DROP COLUMN \`${col}\``);
      }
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

module.exports = { up, down };
