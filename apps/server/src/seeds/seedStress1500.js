"use strict";

// Stress-test seeder CLI (default 1500 products; supports --target=N, --reset, --clean).

const path = require("path");
const dotenv = require("dotenv");

dotenv.config({
  path: path.join(__dirname, "../../.env"),
  override: true,
});

if (process.env.NODE_ENV === "production") {
  console.error(
    "seedStress1500 is a load-test fixture and must never run in production.",
  );
  process.exit(1);
}

const DB = require("../models");
const {
  seedStress1500,
  cleanStressData,
  parseCliArgs,
} = require("./stress1500/runner");

if (require.main === module) {
  const { isClean, reset, targetTotal } = parseCliArgs();
  (isClean ? cleanStressData() : seedStress1500({ targetTotal, reset }))
    .then(async () => {
      await DB.con.close().catch(() => {});
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Stress seed failed:", err);
      await DB.con.close().catch(() => {});
      process.exit(1);
    });
}

module.exports = { seedStress1500, cleanStressData };
