"use strict";
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../models");

async function getColumnsInfo(tableName) {
  const [rows] = await DB.con.query(`SHOW COLUMNS FROM \`${tableName}\``);
  return new Map(rows.map((r) => [r.Field, r]));
}

async function up() {
  const cols = await getColumnsInfo("about_settings");
  if (!cols.has("content")) {
    await DB.con.query(
      "ALTER TABLE `about_settings` ADD COLUMN `content` JSON NULL AFTER `image_url`",
    );
  }
}

async function down() {
  const cols = await getColumnsInfo("about_settings");
  if (cols.has("content")) {
    await DB.con.query("ALTER TABLE `about_settings` DROP COLUMN `content`");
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
