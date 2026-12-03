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

async function up(con = DB.con) {
  if (!(await tableExists(con, "oauth_sessions"))) return;
  await con.query(
    "ALTER TABLE `oauth_sessions` MODIFY COLUMN `invalidation_reason` ENUM('new_login','manual_logout','expired','suspicious','admin_action','password_changed') NULL",
  );
}

async function down(con = DB.con) {
  if (!(await tableExists(con, "oauth_sessions"))) return;
  await con.query(
    "UPDATE `oauth_sessions` SET `invalidation_reason` = 'admin_action' WHERE `invalidation_reason` = 'password_changed'",
  );
  await con.query(
    "ALTER TABLE `oauth_sessions` MODIFY COLUMN `invalidation_reason` ENUM('new_login','manual_logout','expired','suspicious','admin_action') NULL",
  );
}

module.exports = { up, down };
