"use strict";

const redis = require("../utils/redisClient");
const { logSecurityEvent, EVENT } = require("../utils/securityLogger");
const { isPrivateIP } = require("../security/trustProxy");
const { blockIp } = require("./ipBlacklist");
const { sendTelegramMessage } = require("../utils/notify");
const { escape } = require("html-escaper");
const { normalizeIp, parseAllowlist } = require("./adminIpAllowlist");

const RISK_KEY_PREFIX = "iprisk:";
const RISK_WINDOW_SECONDS = 60 * 60;
const RISK_BLOCK_THRESHOLD = 100;
const RISK_BLOCK_TTL_SECONDS = 24 * 60 * 60;
const TARPIT_DELAY_MS = 1500;

const HONEYPOT_EXACT_PATHS = new Set([
  "/wp-login.php",
  "/wp-admin",
  "/phpmyadmin",
  "/pma",
  "/.env",
  "/.git",
  "/.git/config",
  "/backup.sql",
  "/db.sql",
  "/dump.sql",
  "/config.php",
  "/xmlrpc.php",
]);

function isAllowlistedSecurityIp(ip) {
  if (!ip) return false;
  if (isPrivateIP(ip)) return true;
  const allowlist = parseAllowlist(process.env.SECURITY_IP_ALLOWLIST);
  return allowlist.includes(normalizeIp(ip));
}

function isHoneypotPath(reqPath) {
  const normalized = String(reqPath || "").toLowerCase().replace(/\/+$/, "") || "/";
  if (HONEYPOT_EXACT_PATHS.has(normalized)) return true;
  if (normalized.startsWith("/wp-admin/") || normalized.startsWith("/phpmyadmin/")) return true;
  if (normalized.startsWith("/.git/") || normalized.startsWith("/.env.")) return true;

  // On the Express API server, `/admin` is a decoy (real storefront admin lives on web origin).
  if (
    process.env.ADMIN_HONEYPOT_ENABLED !== "false" &&
    (normalized === "/admin" || normalized.startsWith("/admin/"))
  ) {
    return true;
  }
  return false;
}

async function addRiskScore(ip, points, reason) {
  if (!ip || isAllowlistedSecurityIp(ip)) return 0;
  try {
    const key = `${RISK_KEY_PREFIX}${ip}`;
    const nextScore = await redis.incrBy(key, Math.max(1, Math.round(points)));
    if (nextScore === points || nextScore <= points) {
      await redis.expire(key, RISK_WINDOW_SECONDS);
    }
    const clamped = Math.min(100, Number(nextScore) || 0);
    if (clamped >= RISK_BLOCK_THRESHOLD) {
      await blockIp(ip, reason || "risk_threshold", RISK_BLOCK_TTL_SECONDS);
    }
    return clamped;
  } catch {
    return 0;
  }
}

function sendSecurityAlert(title, details) {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) return;
  const lines = [
    `<b>⚠️ ${escape(title)}</b>`,
    ...Object.entries(details).map(([k, v]) => `${escape(k)}: <code>${escape(String(v))}</code>`),
  ];
  sendTelegramMessage(lines.join("\n")).catch(() => {});
}

function deceptionMiddleware(req, res, next) {
  if (!isHoneypotPath(req.path)) return next();

  const allowlisted = isAllowlistedSecurityIp(req.ip);
  logSecurityEvent(
    EVENT.SUSPICIOUS_ACTIVITY,
    {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
      details: {
        reason: "honeypot_triggered",
        path: req.path,
        correlationId: req.correlationId,
        allowlisted,
      },
      req,
    },
    "error",
  );

  if (!allowlisted) {
    addRiskScore(req.ip, 100, `honeypot:${req.path}`).catch(() => {});
    sendSecurityAlert("Honeypot Triggered", {
      path: req.path,
      method: req.method,
      correlationId: req.correlationId || "-",
    });
  }

  const delayMs = allowlisted || process.env.NODE_ENV === "test" ? 0 : TARPIT_DELAY_MS;
  const respond = () => {
    if (!res.headersSent) {
      res.status(404).json({ status: "fail", message: "Not found" });
    }
  };
  if (delayMs > 0) {
    setTimeout(respond, delayMs).unref();
  } else {
    respond();
  }
}

module.exports = {
  deceptionMiddleware,
  isHoneypotPath,
  isAllowlistedSecurityIp,
  addRiskScore,
};
