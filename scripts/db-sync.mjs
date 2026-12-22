import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const serverDir = path.resolve(process.cwd(), "apps/server");
require(path.join(serverDir, "node_modules/dotenv")).config({
  path: path.join(serverDir, ".env"),
});

const DB = require(path.join(serverDir, "src/models"));
const { inspectSchemaDiff } = require(path.join(serverDir, "src/utils/dbSync"));

const args = new Set(process.argv.slice(2));
if (args.has("--force")) {
  console.error("[db:sync] Refused: --force / sync({ force: true }) is forbidden.");
  process.exit(1);
}

const apply = args.has("--apply");
const confirmed = args.has("--confirm");
const allowDrop = args.has("--allow-drop");
const skipBackup = args.has("--skip-backup");
const isProd = process.env.NODE_ENV === "production";

function printPlan(plan) {
  console.log("\n=== Sequelize Model-First Schema Plan ===");
  console.log(`Database : ${process.env.DB_NAME || "(unset)"}`);
  console.log(`Env      : ${process.env.NODE_ENV || "development"}`);
  console.log(`Models   : ${Object.keys(DB.models).length}`);

  const sections = [
    ["Missing tables (will CREATE)", plan.missingTables],
    ["Missing columns (will ADD)", plan.missingColumns],
    ["Column definition differences (will MODIFY)", plan.columnChanges],
    ["Missing indexes (will CREATE INDEX)", plan.missingIndexes],
    ["Extra columns in DB (not in models)", plan.extraColumns],
    ["Unmanaged tables in DB (untouched)", plan.unmanagedTables],
  ];

  for (const [label, items] of sections) {
    if (!items.length) continue;
    console.log(`\n${label} (${items.length}):`);
    for (const item of items) {
      console.log("  -", typeof item === "string" ? item : JSON.stringify(item));
    }
  }

  if (!plan.hasChanges && plan.extraColumns.length === 0) {
    console.log("\nResult: Schema matches all Sequelize models. No changes needed.");
  } else {
    console.log(
      `\nResult: ${plan.hasChanges ? "Schema changes detected." : "Only extra DB columns detected."}`,
    );
  }
}

function runMandatoryBackup() {
  if (skipBackup) {
    if (isProd) {
      console.error("[db:sync] Refused: --skip-backup is not allowed in production.");
      process.exit(1);
    }
    console.warn("[db:sync] WARNING: Skipping pre-sync backup (--skip-backup in non-production).");
    return;
  }

  console.log("\n[db:sync] Running pre-sync backup (scripts/backup-db.mjs)...");
  const backupScript = path.resolve(process.cwd(), "scripts/backup-db.mjs");
  const res = spawnSync(process.execPath, [backupScript], {
    stdio: "inherit",
    env: process.env,
  });
  if (res.status !== 0) {
    console.error(`[db:sync] Pre-sync backup failed (exit ${res.status}). Aborting schema sync.`);
    process.exit(res.status || 1);
  }
}

async function main() {
  await DB.ensureDatabaseExists();
  const beforePlan = await inspectSchemaDiff(DB);
  printPlan(beforePlan);

  if (!apply) {
    return;
  }

  const hasDropWork = allowDrop && beforePlan.extraColumns.length > 0;
  if (!beforePlan.hasChanges && !hasDropWork) {
    console.log("[db:sync] Nothing to apply.");
    return;
  }

  if (!confirmed) {
    console.error(
      "\n[db:sync] Dry-run only. Review the planned changes above, then re-run with --apply --confirm.",
    );
    process.exit(1);
  }

  runMandatoryBackup();

  const alterOption = allowDrop ? true : { drop: false };
  console.log(
    `\n[db:sync] Applying controlled sync({ alter: ${JSON.stringify(alterOption)}, force: false })...`,
  );

  const ddlStatements = [];
  await DB.con.sync({
    alter: alterOption,
    force: false,
    logging: (sql) => {
      if (/^(Executing \([^)]+\): )?(CREATE|ALTER|DROP)\b/i.test(sql)) {
        ddlStatements.push(sql);
        console.log(`  [DDL] ${sql}`);
      }
    },
  });

  console.log(`\n[db:sync] Executed ${ddlStatements.length} DDL statement(s). Verifying schema...`);
  const afterPlan = await inspectSchemaDiff(DB);
  printPlan(afterPlan);
}

main()
  .then(async () => {
    await DB.con.close();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("[db:sync] Failed:", err?.message || err);
    await DB.con.close().catch(() => {});
    process.exit(1);
  });
