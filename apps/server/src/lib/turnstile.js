"use strict";

/**
 * Resolves Cloudflare Turnstile configuration from environment variables.
 * Uses TURNSTILE_SECRET_KEY as the backend enforcement switch and pairs it
 * with TURNSTILE_SITE_KEY (falling back to VITE_TURNSTILE_SITE_KEY).
 */
function getTurnstileConfig() {
  const secretKey = String(process.env.TURNSTILE_SECRET_KEY || "").trim();
  const siteKey = String(
    process.env.TURNSTILE_SITE_KEY || process.env.VITE_TURNSTILE_SITE_KEY || "",
  ).trim();
  const enabled = Boolean(secretKey);

  return {
    enabled,
    secretKey: secretKey || null,
    siteKey: enabled && siteKey ? siteKey : null,
    misconfigured: Boolean(enabled && !siteKey),
  };
}

module.exports = { getTurnstileConfig };
