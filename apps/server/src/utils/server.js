const security = require("../security");
const redis = require("./redisClient");
const sse = require("../lib/sse");
const { isPiiEncryptionEnabled } = require("../lib/piiCrypto");
const { startRetention } = require("./retention");
const { logJson } = require("./logger");
const PORT = process.env.PORT || 3300;
const HOST = process.env.HOST || "127.0.0.1";
const DB_RETRY_MAX_DELAY_MS = 30 * 1000;
module.exports = function server(app) {
  if (process.env.NODE_ENV === "production" && !isPiiEncryptionEnabled()) {
    console.error(
      "[Startup] FATAL: PII_ENCRYPTION_KEY must be set to a valid 32-byte key (64-char hex or base64) in production.",
    );
    process.exit(1);
  }
  if (
    process.env.NODE_ENV === "production" &&
    !String(process.env.INTERNAL_SSR_SECRET || "").trim()
  ) {
    console.error(
      "[Startup] FATAL: INTERNAL_SSR_SECRET must be set in production (shared secret for SSR rate-limit bypass).",
    );
    process.exit(1);
  }
  const DB = require("../models");

  // Bind the HTTP listener first: gating it on the DB sync means a
  // restarting/slow database leaves the server silently not listening,
  // and every request (including login) dies with an empty reply.
  const server = app.listen(PORT, HOST, () =>
    console.log(`App running on http://${HOST}:${PORT}...`),
  );
  security.configureServerTimeout(server);

  let shuttingDown = false;
  const gracefulShutdown = (code, reason) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logJson("warn", "server_shutdown", { reason, code });
    const forceTimer = setTimeout(() => process.exit(code), 10_000);
    if (forceTimer.unref) forceTimer.unref();

    // Close long-lived SSE streams immediately so server.close() doesn't hang.
    if (typeof sse.closeAllClients === "function") {
      sse.closeAllClients();
    }

    server.close(async () => {
      let closeQueue = Promise.resolve();
      try {
        const { jobQueue } = require("./queue");
        if (jobQueue && typeof jobQueue.close === "function") {
          closeQueue = jobQueue.close().catch(() => {});
        }
      } catch (_) {}
      await Promise.allSettled([
        DB.con.close().catch(() => {}),
        typeof redis.quit === "function" ? redis.quit().catch(() => {}) : Promise.resolve(),
        closeQueue,
      ]);
      process.exit(code);
    });
  };

  process.on("unhandledRejection", (e) => {
    console.error("UNHANDLED REJECTION!", e?.name, e?.message);
    gracefulShutdown(1, "UNHANDLED REJECTION!");
  });

  process.on("uncaughtException", (e) => {
    console.error("UNCAUGHT EXCEPTION!", e?.name, e?.message);
    gracefulShutdown(1, "UNCAUGHT EXCEPTION!");
  });

  process.on("SIGTERM", () => gracefulShutdown(0, "SIGTERM received."));
  process.on("SIGINT", () => gracefulShutdown(0, "SIGINT received."));

  // Automatically create missing tables on boot via non-destructive `sync()`
  // (CREATE TABLE IF NOT EXISTS — never `alter: true`, which in MySQL/Sequelize
  // creates duplicate UNIQUE indexes). Schema changes on existing tables are
  // managed explicitly via `npm run migrate:up`. Set DB_SYNC_ON_BOOT=false to skip.
  const shouldSyncOnBoot = process.env.DB_SYNC_ON_BOOT !== "false";

  // Retry with capped backoff so the API self-heals after a DB restart.
  const connectWithRetry = (attempt = 1) => {
    const dbCheck = shouldSyncOnBoot
      ? DB.ensureDatabaseExists().then(() => DB.con.sync())
      : DB.con.authenticate();

    dbCheck
      .then(() => {
        console.log("DB connection ✔️");
        startRetention();
      })
      .catch((e) => {
        const delay = Math.min(DB_RETRY_MAX_DELAY_MS, attempt * 3000);
        console.error(
          `DB connect failed (attempt ${attempt}): ${e.message}. Retrying in ${delay}ms`,
        );
        setTimeout(() => connectWithRetry(attempt + 1), delay);
      });
  };
  connectWithRetry();

  return DB;
};
