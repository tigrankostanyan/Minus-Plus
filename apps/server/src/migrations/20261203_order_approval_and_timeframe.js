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

const OLD_STATUSES = [
  "Ընդունված է",
  "Պատրաստվում է",
  "Ճանապարհին է",
  "Առաքված է",
  "Չեղարկված է",
];

const NEW_STATUSES = [
  "PENDING_APPROVAL",
  "CONFIRMED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
];

const STATUS_UP_MAP = [
  ["Ընդունված է", "PENDING_APPROVAL"],
  ["Պատրաստվում է", "CONFIRMED"],
  ["Ճանապարհին է", "OUT_FOR_DELIVERY"],
  ["Առաքված է", "DELIVERED"],
  ["Չեղարկված է", "CANCELLED"],
];

function formatEnumList(values) {
  return values.map((v) => `'${v}'`).join(", ");
}

async function up(con = DB.con) {
  if (!(await tableExists(con, "orders"))) return;

  if (!(await columnExists(con, "orders", "deliveryTimeframe"))) {
    await con.query(
      "ALTER TABLE `orders` ADD COLUMN `deliveryTimeframe` VARCHAR(120) NULL DEFAULT NULL AFTER `status`",
    );
  }

  await con.query(
    "ALTER TABLE `orders` MODIFY COLUMN `paymentMethod` ENUM('cash', 'idram', 'telcell', 'card') NOT NULL DEFAULT 'cash'",
  );

  // 1. Expand ENUM to accept both old Armenian and new canonical statuses.
  await con.query(
    `ALTER TABLE \`orders\` MODIFY COLUMN \`status\` ENUM(${formatEnumList([
      ...OLD_STATUSES,
      ...NEW_STATUSES,
    ])}) NOT NULL DEFAULT 'PENDING_APPROVAL'`,
  );

  // 2. Map existing rows to canonical status codes.
  for (const [fromStatus, toStatus] of STATUS_UP_MAP) {
    await con.query("UPDATE `orders` SET `status` = ? WHERE `status` = ?", {
      replacements: [toStatus, fromStatus],
    });
  }

  // 3. Narrow ENUM to canonical status codes only.
  await con.query(
    `ALTER TABLE \`orders\` MODIFY COLUMN \`status\` ENUM(${formatEnumList(
      NEW_STATUSES,
    )}) NOT NULL DEFAULT 'PENDING_APPROVAL'`,
  );
}

async function down(con = DB.con) {
  if (!(await tableExists(con, "orders"))) return;

  await con.query(
    `ALTER TABLE \`orders\` MODIFY COLUMN \`status\` ENUM(${formatEnumList([
      ...OLD_STATUSES,
      ...NEW_STATUSES,
    ])}) NOT NULL DEFAULT 'Ընդունված է'`,
  );

  for (const [oldStatus, newStatus] of STATUS_UP_MAP) {
    await con.query("UPDATE `orders` SET `status` = ? WHERE `status` = ?", {
      replacements: [oldStatus, newStatus],
    });
  }

  await con.query(
    `ALTER TABLE \`orders\` MODIFY COLUMN \`status\` ENUM(${formatEnumList(
      OLD_STATUSES,
    )}) NOT NULL DEFAULT 'Ընդունված է'`,
  );

  await con.query(
    "UPDATE `orders` SET `paymentMethod` = 'cash' WHERE `paymentMethod` IN ('idram', 'telcell')",
  );
  await con.query(
    "ALTER TABLE `orders` MODIFY COLUMN `paymentMethod` ENUM('card', 'cash') NOT NULL DEFAULT 'cash'",
  );

  if (await columnExists(con, "orders", "deliveryTimeframe")) {
    await con.query("ALTER TABLE `orders` DROP COLUMN `deliveryTimeframe`");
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
