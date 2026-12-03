const path = require("path");
const dotenv = require("dotenv");

dotenv.config({
  path: path.join(__dirname, "../../.env"),
  override: true,
});

const DB = require("../models");

async function seedAdmin() {
  const { User } = DB.models;
  await User.sync();

  const email = (process.env.ADMIN_EMAIL || "admin@plusminus.am")
    .trim()
    .toLowerCase();
  const isProduction = process.env.NODE_ENV === "production";
  const envPassword = (process.env.ADMIN_PASSWORD || "").trim();
  if (isProduction && !envPassword) {
    throw new Error(
      "[seedAdmin] ADMIN_PASSWORD must be explicitly set when NODE_ENV=production",
    );
  }
  const password = envPassword || "PlusMinus#2026!";
  const name = process.env.ADMIN_NAME || "Ադմինիստրատոր";

  let user = await User.findOne({ where: { email } });

  if (!user) {
    user = await User.create({
      name,
      email,
      password,
      role: "admin",
    });
    console.log(`[seedAdmin] Created admin user: ${email}`);
  } else {
    const updates = {};
    if (user.role !== "admin") updates.role = "admin";
    if (user.disabledAt !== null) updates.disabledAt = null;
    if (Object.keys(updates).length > 0) {
      await user.update(updates);
      console.log(`[seedAdmin] Updated existing admin user: ${email}`);
    } else {
      console.log(`[seedAdmin] Admin user already exists: ${email}`);
    }
  }

  return user;
}

if (require.main === module) {
  seedAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[seedAdmin] Failed:", err);
      process.exit(1);
    });
}

module.exports = { seedAdmin };
