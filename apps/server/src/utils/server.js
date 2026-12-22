const security = require("../security");
const redis = require("./redisClient");
const sse = require("../lib/sse");
const { isPiiEncryptionEnabled } = require("../lib/piiCrypto");
const { startRetention } = require("./retention");
const { logJson } = require("./logger");
const { syncDatabaseOnBoot } = require("./dbSync");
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

  // Bind the HTTP listener first: gating it on the DB sync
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
          closeQueue = jobQueue.close().catch(() => { });
        }
      } catch (_) { }
      await Promise.allSettled([
        DB.con.close().catch(() => { }),
        typeof redis.quit === "function" ? redis.quit().catch(() => { }) : Promise.resolve(),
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

  // Model-First schema sync on boot via dbSync.syncDatabaseOnBoot:
  // - Development: `sync({ alter: true, force: false })` (or `sync({ force: false })` if DB_SYNC_ALTER=false)
  // - Production: non-destructive `sync({ force: false })` (CREATE TABLE IF NOT EXISTS only)
  // - DB_SYNC_ON_BOOT=false: `authenticate()` only
  // Retry with capped backoff so the API self-heals after a DB restart.
  const connectWithRetry = (attempt = 1) => {
    syncDatabaseOnBoot(DB)
      .then(({ mode }) => {
        console.log(`DB connection ✔️ (${mode})`);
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
