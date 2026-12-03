"use strict";

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../utils/db");
const pii = require("../lib/piiCrypto");
const { normalizeArmenianPhone } = require("../utils/phone");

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

function normalizePhoneForIndex(raw) {
  const str = String(raw ?? "").trim();
  if (!str) return "";
  return normalizeArmenianPhone(str) || str.replace(/\s+/g, "");
}

async function up(con = DB.con) {
  if (await tableExists(con, "orders")) {
    await con.query("ALTER TABLE `orders` MODIFY COLUMN `phone` VARCHAR(255) NOT NULL");
    await con.query("ALTER TABLE `orders` MODIFY COLUMN `address` TEXT NOT NULL");
    if (await columnExists(con, "orders", "locationResolvedAddress")) {
      await con.query(
        "ALTER TABLE `orders` MODIFY COLUMN `locationResolvedAddress` TEXT NULL",
      );
    }

    if (!(await columnExists(con, "orders", "phoneBlindIndex"))) {
      await con.query(
        "ALTER TABLE `orders` ADD COLUMN `phoneBlindIndex` VARCHAR(64) NULL DEFAULT NULL AFTER `phone`",
      );
    }

    if (!(await indexExists(con, "orders", "orders_phone_blind_index"))) {
      await con.query(
        "CREATE INDEX `orders_phone_blind_index` ON `orders` (`phoneBlindIndex`)",
      );
    }

    if (pii.isPiiEncryptionEnabled()) {
      const BATCH_SIZE = 200;
      let lastId = 0;
      while (true) {
        const [rows] = await con.query(
          `SELECT id, phone, phoneBlindIndex, address, locationResolvedAddress
           FROM \`orders\`
           WHERE id > ?
           ORDER BY id ASC
           LIMIT ${BATCH_SIZE}`,
          { replacements: [lastId] },
        );
        if (!Array.isArray(rows) || rows.length === 0) break;

        for (const row of rows) {
          lastId = row.id;
          const plainPhone = pii.isEncrypted(row.phone)
            ? pii.decryptPii(row.phone)
            : String(row.phone || "").trim();
          const nextPhone = pii.isEncrypted(row.phone)
            ? row.phone
            : pii.encryptPii(plainPhone);
          const nextBlindIdx =
            row.phoneBlindIndex || pii.blindIndex(normalizePhoneForIndex(plainPhone));
          const nextAddress =
            row.address && !pii.isEncrypted(row.address)
              ? pii.encryptPii(row.address)
              : row.address;
          const nextResolved =
            row.locationResolvedAddress && !pii.isEncrypted(row.locationResolvedAddress)
              ? pii.encryptPii(row.locationResolvedAddress)
              : row.locationResolvedAddress;

          const changed =
            nextPhone !== row.phone ||
            nextBlindIdx !== row.phoneBlindIndex ||
            nextAddress !== row.address ||
            nextResolved !== row.locationResolvedAddress;

          if (changed) {
            await con.query(
              `UPDATE \`orders\`
               SET phone = ?, phoneBlindIndex = ?, address = ?, locationResolvedAddress = ?
               WHERE id = ?`,
              {
                replacements: [
                  nextPhone,
                  nextBlindIdx,
                  nextAddress,
                  nextResolved,
                  row.id,
                ],
              },
            );
          }
        }
      }
    }
  }

  // Also backfill any legacy plaintext users.mfaSecret rows when PII_ENCRYPTION_KEY is set.
  if (pii.isPiiEncryptionEnabled() && (await tableExists(con, "users"))) {
    if (await columnExists(con, "users", "mfaSecret")) {
      const [users] = await con.query(
        "SELECT id, mfaSecret FROM `users` WHERE mfaSecret IS NOT NULL AND mfaSecret != ''",
      );
      for (const u of users || []) {
        if (!pii.isEncrypted(u.mfaSecret)) {
          await con.query("UPDATE `users` SET mfaSecret = ? WHERE id = ?", {
            replacements: [pii.encryptPii(u.mfaSecret), u.id],
          });
        }
      }
    }
  }
}

async function down(con = DB.con) {
  if (!(await tableExists(con, "orders"))) return;
  if (await indexExists(con, "orders", "orders_phone_blind_index")) {
    await con.query("DROP INDEX `orders_phone_blind_index` ON `orders`");
  }
  if (await columnExists(con, "orders", "phoneBlindIndex")) {
    await con.query("ALTER TABLE `orders` DROP COLUMN `phoneBlindIndex`");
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
