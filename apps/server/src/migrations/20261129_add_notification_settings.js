"use strict";

async function up(con) {
  const [cols] = await con.query("SHOW COLUMNS FROM `site_settings` LIKE 'notificationSettings'");
  if (cols.length === 0) {
    await con.query(
      "ALTER TABLE `site_settings` ADD COLUMN `notificationSettings` TEXT NULL AFTER `logo_url`",
    );
  }
}

async function down(con) {
  const [cols] = await con.query("SHOW COLUMNS FROM `site_settings` LIKE 'notificationSettings'");
  if (cols.length > 0) {
    await con.query("ALTER TABLE `site_settings` DROP COLUMN `notificationSettings`");
  }
}

module.exports = { up, down };
