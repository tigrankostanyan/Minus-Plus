"use strict";

const { sanitizeForLog } = require("./securityLogger");

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

function getMinLevel() {
  const env = String(process.env.LOG_LEVEL || "").toLowerCase();
  if (LEVELS[env]) return LEVELS[env];
  if (process.env.NODE_ENV === "test") return LEVELS.error;
  return LEVELS.info;
}

function logJson(level, message, meta = {}) {
  const num = LEVELS[level] ?? LEVELS.info;
  if (num < getMinLevel()) return;

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...sanitizeForLog(meta),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

function requestLogMiddleware(req, res, next) {
  if (process.env.NODE_ENV === "test" || process.env.JEST_WORKER_ID !== undefined) return next();
  const start = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const status = res.statusCode;
    const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info";
    logJson(level, "http_request", {
      correlationId: req.correlationId,
      method: req.method,
      path: req.path,
      status,
      durationMs,
      ...(req.user?.role === "admin" ? { adminId: req.user.id } : {}),
    });
  });
  next();
}

module.exports = { logJson, requestLogMiddleware };
