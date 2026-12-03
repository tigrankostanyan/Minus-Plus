"use strict";

const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });

const DB = require("../utils/db");

const MIGRATIONS_DIR = __dirname;
const META_TABLE = "SequelizeMeta";

async function ensureMetaTable(con = DB.con) {
  await con.query(`
    CREATE TABLE IF NOT EXISTS \`${META_TABLE}\` (
      \`name\` VARCHAR(255) NOT NULL PRIMARY KEY,
      \`executedAt\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

function listMigrationFiles(dir = MIGRATIONS_DIR) {
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d{8}_.+\.js$/.test(f))
    .sort();
}

async function getAppliedMigrations(con = DB.con) {
  await ensureMetaTable(con);
  const [rows] = await con.query(
    `SELECT \`name\` FROM \`${META_TABLE}\` ORDER BY \`name\` ASC`,
  );
  return rows.map((r) => r.name);
}

async function getStatus(con = DB.con, dir = MIGRATIONS_DIR) {
  const files = listMigrationFiles(dir);
  const applied = new Set(await getAppliedMigrations(con));
  return {
    applied: files.filter((f) => applied.has(f)),
    pending: files.filter((f) => !applied.has(f)),
  };
}

const MIGRATION_LOCK_NAME = "plusminus_migrations";

async function withMigrationLock(con, work) {
  let locked = false;
  try {
    const [rows] = await con.query("SELECT GET_LOCK(?, 30) AS acquired", {
      replacements: [MIGRATION_LOCK_NAME],
    });
    const acquired = rows?.[0]?.acquired;
    if (acquired === 0 || acquired === "0") {
      throw new Error("Could not acquire migration advisory lock within 30s");
    }
    locked = acquired === 1 || acquired === "1";
  } catch (err) {
    if (err.message.includes("advisory lock")) throw err;
  }
  try {
    return await work();
  } finally {
    if (locked) {
      await con
        .query("SELECT RELEASE_LOCK(?)", { replacements: [MIGRATION_LOCK_NAME] })
        .catch(() => {});
    }
  }
}

async function migrateUp(con = DB.con, dir = MIGRATIONS_DIR) {
  return withMigrationLock(con, async () => {
    const { pending } = await getStatus(con, dir);
    const executed = [];
    for (const file of pending) {
      const mod = require(path.join(dir, file));
      if (typeof mod.up !== "function") {
        throw new Error(`Migration ${file} does not export an up() function`);
      }
      await mod.up(con);
      await con.query(`INSERT INTO \`${META_TABLE}\` (\`name\`) VALUES (?)`, {
        replacements: [file],
      });
      executed.push(file);
    }
    return executed;
  });
}

async function migrateDown(con = DB.con, dir = MIGRATIONS_DIR) {
  return withMigrationLock(con, async () => {
    const applied = await getAppliedMigrations(con);
    if (applied.length === 0) return null;
    const last = applied[applied.length - 1];
    const mod = require(path.join(dir, last));
    if (typeof mod.down !== "function") {
      throw new Error(`Migration ${last} does not export a down() function`);
    }
    await mod.down(con);
    await con.query(`DELETE FROM \`${META_TABLE}\` WHERE \`name\` = ?`, {
      replacements: [last],
    });
    return last;
  });
}

async function main() {
  const cmd = process.argv[2] || "status";
  try {
    await DB.con.authenticate();
    if (cmd === "status") {
      const { applied, pending } = await getStatus();
      console.log(`Applied (${applied.length}):`, applied.join(", ") || "(none)");
      console.log(`Pending (${pending.length}):`, pending.join(", ") || "(none)");
    } else if (cmd === "up") {
      const ran = await migrateUp();
      console.log(
        ran.length
          ? `Applied ${ran.length} migration(s): ${ran.join(", ")}`
          : "No pending migrations.",
      );
    } else if (cmd === "down") {
      const reverted = await migrateDown();
      console.log(
        reverted ? `Reverted migration: ${reverted}` : "No migrations to revert.",
      );
    } else {
      console.error(`Unknown command: ${cmd}. Use: status | up | down`);
      process.exitCode = 1;
    }
  } finally {
    await DB.con.close().catch(() => {});
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error("[migrations] failed:", err);
    process.exit(1);
  });
}

module.exports = {
  META_TABLE,
  ensureMetaTable,
  listMigrationFiles,
  getAppliedMigrations,
  getStatus,
  migrateUp,
  migrateDown,
};
