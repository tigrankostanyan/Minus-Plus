"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });
const DB = require("../models");

async function getColumnsInfo(tableName) {
  const [rows] = await DB.con.query(`SHOW COLUMNS FROM \`${tableName}\``);
  return new Map(rows.map((r) => [r.Field, r]));
}

async function up() {
  const cols = await getColumnsInfo("promo_banners");
  if (!cols.has("placement")) {
    await DB.con.query(
      "ALTER TABLE `promo_banners` ADD COLUMN `placement` VARCHAR(32) NOT NULL DEFAULT 'promo_row' AFTER `image`",
    );
  }

  // Seed 2 independent hero_side banners if none exist yet, cloning from the first 2 active promo_row banners
  const [existingSide] = await DB.con.query(
    "SELECT id FROM `promo_banners` WHERE `placement` = 'hero_side' LIMIT 1",
  );
  if (existingSide.length === 0) {
    const [topRows] = await DB.con.query(
      "SELECT * FROM `promo_banners` WHERE `placement` = 'promo_row' AND `isActive` = 1 ORDER BY `sortControl` ASC, `id` ASC LIMIT 2",
    );
    const imagesDir = path.join(__dirname, "../../public/images/promo_banners");
    for (let i = 0; i < topRows.length; i++) {
      const src = topRows[i];
      const sideCode = `hero-side-${i + 1}`;
      const [insertRes] = await DB.con.query(
        "INSERT INTO `promo_banners` (`code`, `title`, `ctaLabel`, `category`, `bgColor`, `image`, `placement`, `isActive`, `sortControl`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?, 'hero_side', 1, ?, NOW(), NOW())",
        {
          replacements: [
            sideCode,
            src.title || "",
            src.ctaLabel || "",
            src.category,
            src.bgColor || "#F0ECE3",
            src.image || "",
            i + 1,
          ],
        },
      );
      const newBannerId = typeof insertRes === "number" ? insertRes : insertRes?.insertId;
      const [srcFiles] = await DB.con.query(
        "SELECT * FROM `files` WHERE `table_name` = 'promo_banners' AND `row_id` = ? AND `name_used` = 'promo_banner_img' LIMIT 1",
        { replacements: [src.id] },
      );
      if (srcFiles.length > 0 && newBannerId) {
        const f = srcFiles[0];
        const newName = crypto.randomBytes(32).toString("hex");
        for (const sz of ["large", "small"]) {
          const srcPath = path.join(imagesDir, sz, `${f.name}.${f.ext}`);
          const dstPath = path.join(imagesDir, sz, `${newName}.${f.ext}`);
          if (fs.existsSync(srcPath)) {
            fs.copyFileSync(srcPath, dstPath);
          }
        }
        await DB.con.query(
          "INSERT INTO `files` (`table_name`, `row_id`, `name`, `name_original`, `name_used`, `ext`, `type`, `sizes`, `sort`, `createdAt`, `updatedAt`) VALUES ('promo_banners', ?, ?, ?, 'promo_banner_img', ?, ?, ?, 0, NOW(), NOW())",
          {
            replacements: [
              newBannerId,
              newName,
              f.name_original,
              f.ext,
              f.type,
              typeof f.sizes === "string" ? f.sizes : JSON.stringify(f.sizes),
            ],
          },
        );
      }
    }
  }
}

async function down() {
  await DB.con.query("DELETE FROM `promo_banners` WHERE `placement` = 'hero_side'");
  const cols = await getColumnsInfo("promo_banners");
  if (cols.has("placement")) {
    await DB.con.query("ALTER TABLE `promo_banners` DROP COLUMN `placement`");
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
