"use strict";

const { logSecurityEvent, EVENT } = require("../utils/securityLogger");

function normalizeIp(ip) {
  if (!ip) return "";
  const trimmed = String(ip).trim();
  return trimmed.startsWith("::ffff:") ? trimmed.slice(7) : trimmed;
}

function parseAllowlist(raw) {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split(",")
    .map((entry) => normalizeIp(entry))
    .filter(Boolean);
}

/**
 * Optional IP allowlist for admin routes.
 * Configured via ADMIN_IP_ALLOWLIST="1.2.3.4,5.6.7.8" (empty = disabled).
 */
function adminIpAllowlist(req, res, next) {
  const allowed = parseAllowlist(process.env.ADMIN_IP_ALLOWLIST);
  if (allowed.length === 0) return next();

  const clientIp = normalizeIp(req.ip);
  if (allowed.includes(clientIp)) return next();

  logSecurityEvent(
    EVENT.ADMIN_ACCESS_DENIED,
    {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
      details: { reason: "ip_not_allowlisted", path: req.originalUrl },
      req,
    },
    "warn",
  );
  return res.status(403).json({
    status: "fail",
    error: "admin_ip_forbidden",
    message: "Access denied.",
  });
}

module.exports = { adminIpAllowlist, parseAllowlist, normalizeIp };
