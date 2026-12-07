const Sequelize = require("sequelize");
const mysql = require("mysql2/promise");
const dbName = process.env.DB_NAME;
const dbUsername = process.env.DB_USERNAME;
const dbPassword = process.env.DB_PASSWORD;
// 'localhost' may resolve to ::1 first and slow/fail the connect; use IPv4.
const dbSocket = process.env.DB_SOCKET || null;
const dbHost =
  process.env.DB_HOST === "localhost" ? "127.0.0.1" : process.env.DB_HOST;
const dbPort = Number(process.env.DB_PORT) || 3306;
const SAFE_DB_NAME_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const dbConfig = {
  ...(dbSocket
    ? { dialectOptions: { socketPath: dbSocket } }
    : { host: dbHost, port: dbPort }),
  dialect: "mysql",
  logging: false,
  pool: {
    max: Number(process.env.DB_POOL_MAX) || 25,
    min: Number(process.env.DB_POOL_MIN) || 2,
    acquire: 20000,
    idle: 5000,
  },
  define: {
    timestamps: true,
    createdAt: true,
    updatedAt: true,
    freezeTableName: true,
    charset: "utf8mb4",
    collate: "utf8mb4_unicode_ci",
  },
};

async function ensureDatabaseExists(opts = {}) {
  const targetDb = opts.database ?? dbName;
  if (!targetDb) {
    throw new Error("DB_NAME is not configured");
  }
  if (!SAFE_DB_NAME_RE.test(targetDb)) {
    throw new Error(`Invalid DB_NAME identifier: "${targetDb}"`);
  }
  const targetSocket = opts.socketPath ?? dbSocket;
  const conn = await mysql.createConnection({
    ...(targetSocket
      ? { socketPath: targetSocket }
      : { host: opts.host ?? dbHost, port: opts.port ?? dbPort }),
    user: opts.user ?? dbUsername,
    password: opts.password ?? dbPassword,
    connectTimeout: 10000,
  });
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${targetDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } catch (err) {
    // Managed/shared MySQL users often lack global CREATE DATABASE privilege
    // when the database is already pre-provisioned; let Sequelize connect next.
    if (err?.code !== "ER_DBACCESS_DENIED_ERROR" && err?.errno !== 1044) {
      throw err;
    }
  } finally {
    await conn.end().catch(() => {});
  }
}

const connect = new Sequelize(dbName, dbUsername, dbPassword, dbConfig);
const DB = { con: connect, Sequelize, ensureDatabaseExists };
module.exports = DB;
