"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../models");

const COLUMNS_TO_DROP = ["shortName", "bgClass", "iconName", "accentColor"];

async function getColumnsInfo(tableName) {
  const [rows] = await DB.con.query(`SHOW COLUMNS FROM \`${tableName}\``);
  return new Map(rows.map((r) => [r.Field, r]));
}

async function up() {
  const cols = await getColumnsInfo("categories");
  for (const col of COLUMNS_TO_DROP) {
    if (cols.has(col)) {
      await DB.con.query(`ALTER TABLE \`categories\` DROP COLUMN \`${col}\``);
    }
  }
}

async function down() {
  const cols = await getColumnsInfo("categories");
  if (!cols.has("shortName")) {
    await DB.con.query(
      "ALTER TABLE `categories` ADD COLUMN `shortName` VARCHAR(100) NOT NULL DEFAULT '' AFTER `name`",
    );
  }
  if (!cols.has("bgClass")) {
    await DB.con.query(
      "ALTER TABLE `categories` ADD COLUMN `bgClass` VARCHAR(100) NOT NULL DEFAULT 'bg-emerald-50' AFTER `shortName`",
    );
  }
  if (!cols.has("iconName")) {
    await DB.con.query(
      "ALTER TABLE `categories` ADD COLUMN `iconName` VARCHAR(100) NOT NULL DEFAULT 'Package' AFTER `bgClass`",
    );
  }
  if (!cols.has("accentColor")) {
    await DB.con.query(
      "ALTER TABLE `categories` ADD COLUMN `accentColor` VARCHAR(50) NOT NULL DEFAULT '#3BB77E' AFTER `iconName`",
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
