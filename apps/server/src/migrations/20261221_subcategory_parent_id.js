"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../models");

async function getColumnsInfo(tableName) {
  const [rows] = await DB.con.query(`SHOW COLUMNS FROM \`${tableName}\``);
  return new Map(rows.map((r) => [r.Field, r]));
}

async function getIndexNames(tableName) {
  const [rows] = await DB.con.query(`SHOW INDEX FROM \`${tableName}\``);
  return new Set(rows.map((r) => r.Key_name));
}

async function up() {
  const cols = await getColumnsInfo("subcategories");
  if (!cols.has("parentId")) {
    await DB.con.query(
      "ALTER TABLE `subcategories` ADD COLUMN `parentId` INT NULL AFTER `categoryId`",
    );
  }
  const indexes = await getIndexNames("subcategories");
  if (!indexes.has("subcategories_parent_id")) {
    await DB.con.query(
      "CREATE INDEX `subcategories_parent_id` ON `subcategories` (`parentId`)",
    );
  }
}

async function down() {
  const indexes = await getIndexNames("subcategories");
  if (indexes.has("subcategories_parent_id")) {
    await DB.con.query(
      "DROP INDEX `subcategories_parent_id` ON `subcategories`",
    );
  }
  const cols = await getColumnsInfo("subcategories");
  if (cols.has("parentId")) {
    await DB.con.query(
      "ALTER TABLE `subcategories` DROP COLUMN `parentId`",
    );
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
