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

const OLD_PRODUCT_INDEXES = [
  "idx_products_active_rating",
  "idx_products_active_rating_id",
  "idx_products_active_popular",
  "idx_products_cat_popular",
  "idx_products_subcat_popular",
  "idx_products_active_featured",
  "idx_products_active_new",
];

const NEW_PRODUCT_INDEXES = [
  {
    name: "idx_products_active_popular",
    columns: "`isActive`, `deletedAt`, `isPopular`, `id`",
  },
  {
    name: "idx_products_cat_popular",
    columns: "`isActive`, `deletedAt`, `categoryId`, `isPopular`, `id`",
  },
  {
    name: "idx_products_subcat_popular",
    columns: "`isActive`, `deletedAt`, `subcategoryId`, `isPopular`, `id`",
  },
  {
    name: "idx_products_active_featured",
    columns: "`isActive`, `deletedAt`, `isFeatured`, `isPopular`, `id`",
  },
  {
    name: "idx_products_active_new",
    columns: "`isActive`, `deletedAt`, `isNew`, `isPopular`, `id`",
  },
];

async function up(con = DB.con) {
  // 1. Drop the reviews table completely (FKs and indexes go with it).
  await con.query("DROP TABLE IF EXISTS `reviews`");

  // 2. Remove review columns & index from orders.
  if (await tableExists(con, "orders")) {
    if (await indexExists(con, "orders", "orders_review_status")) {
      await con.query("DROP INDEX `orders_review_status` ON `orders`");
    }
    for (const col of ["reviewSmsSentAt", "reviewedAt", "reviewStatus"]) {
      if (await columnExists(con, "orders", col)) {
        await con.query(`ALTER TABLE \`orders\` DROP COLUMN \`${col}\``);
      }
    }
  }

  // 3. Drop rating/reviewCount indexes, drop columns, and rebuild composite indexes on products.
  if (await tableExists(con, "products")) {
    for (const idxName of OLD_PRODUCT_INDEXES) {
      if (await indexExists(con, "products", idxName)) {
        await con.query(`DROP INDEX \`${idxName}\` ON \`products\``);
      }
    }
    for (const col of ["rating", "reviewCount", "isTopRated"]) {
      if (await columnExists(con, "products", col)) {
        await con.query(`ALTER TABLE \`products\` DROP COLUMN \`${col}\``);
      }
    }
    for (const idx of NEW_PRODUCT_INDEXES) {
      if (!(await indexExists(con, "products", idx.name))) {
        await con.query(`CREATE INDEX \`${idx.name}\` ON \`products\` (${idx.columns})`);
      }
    }
  }

  // 4. Remove rating column from deals.
  if (await tableExists(con, "deals")) {
    if (await columnExists(con, "deals", "rating")) {
      await con.query("ALTER TABLE `deals` DROP COLUMN `rating`");
    }
  }

  // 5. Remove any persisted 'reviews' admin menu entry.
  if (await tableExists(con, "admin_menu_items")) {
    await con.query("DELETE FROM `admin_menu_items` WHERE `tabKey` = 'reviews'");
  }
}

async function down(con = DB.con) {
  if (await tableExists(con, "deals")) {
    if (!(await columnExists(con, "deals", "rating"))) {
      await con.query(
        "ALTER TABLE `deals` ADD COLUMN `rating` DECIMAL(3, 2) NOT NULL DEFAULT 5.00",
      );
    }
  }

  if (await tableExists(con, "products")) {
    for (const idx of NEW_PRODUCT_INDEXES) {
      if (await indexExists(con, "products", idx.name)) {
        await con.query(`DROP INDEX \`${idx.name}\` ON \`products\``);
      }
    }
    if (!(await columnExists(con, "products", "rating"))) {
      await con.query(
        "ALTER TABLE `products` ADD COLUMN `rating` DECIMAL(3, 2) NOT NULL DEFAULT 5.00",
      );
    }
    if (!(await columnExists(con, "products", "reviewCount"))) {
      await con.query(
        "ALTER TABLE `products` ADD COLUMN `reviewCount` INT NOT NULL DEFAULT 0",
      );
    }
    if (!(await columnExists(con, "products", "isTopRated"))) {
      await con.query(
        "ALTER TABLE `products` ADD COLUMN `isTopRated` TINYINT(1) NOT NULL DEFAULT 0",
      );
    }
    const restoredIndexes = [
      { name: "idx_products_active_popular", cols: "`isActive`, `deletedAt`, `isPopular`, `reviewCount`, `id`" },
      { name: "idx_products_active_rating", cols: "`isActive`, `deletedAt`, `rating`, `reviewCount`" },
      { name: "idx_products_cat_popular", cols: "`isActive`, `deletedAt`, `categoryId`, `isPopular`, `reviewCount`, `id`" },
      { name: "idx_products_subcat_popular", cols: "`isActive`, `deletedAt`, `subcategoryId`, `isPopular`, `reviewCount`, `id`" },
      { name: "idx_products_active_rating_id", cols: "`isActive`, `deletedAt`, `rating`, `reviewCount`, `id`" },
      { name: "idx_products_active_featured", cols: "`isActive`, `deletedAt`, `isFeatured`, `isPopular`, `reviewCount`, `id`" },
      { name: "idx_products_active_new", cols: "`isActive`, `deletedAt`, `isNew`, `isPopular`, `reviewCount`, `id`" },
    ];
    for (const idx of restoredIndexes) {
      if (!(await indexExists(con, "products", idx.name))) {
        await con.query(`CREATE INDEX \`${idx.name}\` ON \`products\` (${idx.cols})`);
      }
    }
  }

  if (await tableExists(con, "orders")) {
    if (!(await columnExists(con, "orders", "reviewStatus"))) {
      await con.query(
        "ALTER TABLE `orders` ADD COLUMN `reviewStatus` ENUM('pending', 'completed') NOT NULL DEFAULT 'pending'",
      );
    }
    if (!(await columnExists(con, "orders", "reviewedAt"))) {
      await con.query("ALTER TABLE `orders` ADD COLUMN `reviewedAt` DATETIME NULL");
    }
    if (!(await columnExists(con, "orders", "reviewSmsSentAt"))) {
      await con.query("ALTER TABLE `orders` ADD COLUMN `reviewSmsSentAt` DATETIME NULL");
    }
    if (!(await indexExists(con, "orders", "orders_review_status"))) {
      await con.query("CREATE INDEX `orders_review_status` ON `orders` (`reviewStatus`)");
    }
  }

  if (!(await tableExists(con, "reviews"))) {
    await con.query(`
      CREATE TABLE \`reviews\` (
        \`id\` int(11) NOT NULL AUTO_INCREMENT,
        \`rating\` int(11) NOT NULL,
        \`name\` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
        \`type\` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
        \`user_id\` int(11) DEFAULT NULL,
        \`product_id\` int(11) DEFAULT NULL,
        \`order_id\` int(11) DEFAULT NULL,
        \`order_code\` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
        \`comment\` text COLLATE utf8mb4_unicode_ci,
        \`date\` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`createdAt\` datetime NOT NULL,
        \`updatedAt\` datetime NOT NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`reviews_user_id_product_id\` (\`user_id\`,\`product_id\`),
        UNIQUE KEY \`reviews_order_id_product_id\` (\`order_id\`,\`product_id\`),
        KEY \`reviews_product_id\` (\`product_id\`),
        KEY \`reviews_user_id\` (\`user_id\`),
        KEY \`reviews_order_id\` (\`order_id\`),
        KEY \`idx_reviews_product_date\` (\`product_id\`,\`date\`,\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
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
