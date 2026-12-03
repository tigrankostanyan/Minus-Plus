"use strict";

const { logSecurityEvent, EVENT } = require("../utils/securityLogger");
const { addRiskScore } = require("./deception");

async function verifyTurnstile(token, remoteIp) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || !token.trim()) return false;

  try {
    const form = new URLSearchParams({
      secret,
      response: token.trim(),
      ...(remoteIp ? { remoteip: remoteIp } : {}),
    });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.success);
  } catch {
    return false;
  }
}

/**
 * Protects anonymous checkout POST /orders against automated abuse:
 * 1) Rejects requests with filled honeypot fields (`website`, `company_url`).
 * 2) Enforces Cloudflare Turnstile when TURNSTILE_SECRET_KEY is configured.
 */
async function checkoutGuard(req, res, next) {
  const honeypot = req.body?.website || req.body?.company_url;
  if (typeof honeypot === "string" && honeypot.trim().length > 0) {
    logSecurityEvent(
      EVENT.BOT_DETECTED,
      {
        ip: req.ip,
        userAgent: req.headers["user-agent"],
        details: { reason: "checkout_honeypot", correlationId: req.correlationId },
        req,
      },
      "warn",
    );
    addRiskScore(req.ip, 40, "checkout_honeypot").catch(() => {});
    return res.status(400).json({
      status: "fail",
      code: "INVALID_REQUEST",
      message: "Պատվերի հարցումը մերժվեց։",
    });
  }

  if (process.env.TURNSTILE_SECRET_KEY) {
    const ok = await verifyTurnstile(req.body?.turnstileToken, req.ip);
    if (!ok) {
      logSecurityEvent(
        EVENT.BOT_DETECTED,
        {
          ip: req.ip,
          userAgent: req.headers["user-agent"],
          details: { reason: "turnstile_failed", correlationId: req.correlationId },
          req,
        },
        "warn",
      );
      return res.status(403).json({
        status: "fail",
        code: "CAPTCHA_FAILED",
        message: "Խնդրում ենք անցնել անվտանգության ստուգումը։",
      });
    }
  }

  next();
}

module.exports = { checkoutGuard, verifyTurnstile };
