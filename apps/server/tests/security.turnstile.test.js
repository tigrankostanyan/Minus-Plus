"use strict";

jest.mock("../src/utils/securityLogger", () => ({
  logSecurityEvent: jest.fn(),
  EVENT: { BOT_DETECTED: "auth.bot_detected" },
}));
jest.mock("../src/middleware/deception", () => ({
  addRiskScore: jest.fn(async () => {}),
}));
jest.mock("../src/utils/cache", () => ({
  get: jest.fn(async () => null),
  set: jest.fn(async () => {}),
  del: jest.fn(async () => {}),
}));
jest.mock("../src/models", () => ({
  models: {
    SiteSetting: {
      findOne: jest.fn(async () => ({
        get: () => ({ id: 1, logo_url: null, notificationSettings: { secret: "x" } }),
      })),
    },
  },
}));

const { checkoutGuard } = require("../src/middleware/checkoutGuard");
const siteSettingCtrl = require("../src/controllers/siteSetting");

function makeReqRes(body = {}) {
  const req = {
    body,
    ip: "127.0.0.1",
    headers: { "user-agent": "jest" },
    time: Date.now(),
  };
  const res = {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    },
  };
  const next = jest.fn();
  return { req, res, next };
}

describe("BUG-06: Cloudflare Turnstile integration (enabled, disabled, expired, retry, misconfigured)", () => {
  const origSecret = process.env.TURNSTILE_SECRET_KEY;
  const origSiteKey = process.env.TURNSTILE_SITE_KEY;
  const origViteSiteKey = process.env.VITE_TURNSTILE_SITE_KEY;
  const origFetch = global.fetch;

  afterEach(() => {
    if (origSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = origSecret;
    if (origSiteKey === undefined) delete process.env.TURNSTILE_SITE_KEY;
    else process.env.TURNSTILE_SITE_KEY = origSiteKey;
    if (origViteSiteKey === undefined) delete process.env.VITE_TURNSTILE_SITE_KEY;
    else process.env.VITE_TURNSTILE_SITE_KEY = origViteSiteKey;
    global.fetch = origFetch;
    jest.clearAllMocks();
  });

  test("allows checkout without token and hides site key when Turnstile is disabled", async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    delete process.env.TURNSTILE_SITE_KEY;
    delete process.env.VITE_TURNSTILE_SITE_KEY;

    const { req, res, next } = makeReqRes({ customerName: "Արամ" });
    await checkoutGuard(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);

    const cfg = makeReqRes();
    siteSettingCtrl.getSiteSettings(cfg.req, cfg.res, cfg.next);
    await new Promise((r) => setImmediate(r));
    expect(cfg.res.payload?.data?.turnstileEnabled).toBe(false);
    expect(cfg.res.payload?.data?.turnstileSiteKey).toBeNull();
  });

  test("exposes site key, rejects missing and expired tokens with 403, and accepts retry with fresh valid token", async () => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    process.env.TURNSTILE_SITE_KEY = "test-site-key";

    const cfg = makeReqRes();
    siteSettingCtrl.getSiteSettings(cfg.req, cfg.res, cfg.next);
    await new Promise((r) => setImmediate(r));
    expect(cfg.res.payload?.data?.turnstileEnabled).toBe(true);
    expect(cfg.res.payload?.data?.turnstileSiteKey).toBe("test-site-key");

    // 1) Missing token -> 403 CAPTCHA_FAILED
    const missing = makeReqRes({ customerName: "Արամ" });
    await checkoutGuard(missing.req, missing.res, missing.next);
    expect(missing.next).not.toHaveBeenCalled();
    expect(missing.res.statusCode).toBe(403);
    expect(missing.res.payload?.code).toBe("CAPTCHA_FAILED");

    // 2) Expired / duplicate token -> Cloudflare returns success: false -> 403 CAPTCHA_FAILED
    global.fetch = jest.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: false, "error-codes": ["timeout-or-duplicate"] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });

    const expired = makeReqRes({ customerName: "Արամ", turnstileToken: "expired-token" });
    await checkoutGuard(expired.req, expired.res, expired.next);
    expect(expired.next).not.toHaveBeenCalled();
    expect(expired.res.statusCode).toBe(403);
    expect(expired.res.payload?.code).toBe("CAPTCHA_FAILED");

    // 3) Retry with fresh valid token -> passes through
    const retry = makeReqRes({ customerName: "Արամ", turnstileToken: "fresh-valid-token" });
    await checkoutGuard(retry.req, retry.res, retry.next);
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(retry.next).toHaveBeenCalledTimes(1);
  });

  test("falls back to VITE_TURNSTILE_SITE_KEY when TURNSTILE_SITE_KEY is unset and fails closed when no site key exists", async () => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    delete process.env.TURNSTILE_SITE_KEY;
    process.env.VITE_TURNSTILE_SITE_KEY = "vite-fallback-key";

    const fallbackCfg = makeReqRes();
    siteSettingCtrl.getSiteSettings(fallbackCfg.req, fallbackCfg.res, fallbackCfg.next);
    await new Promise((r) => setImmediate(r));
    expect(fallbackCfg.res.payload?.data?.turnstileEnabled).toBe(true);
    expect(fallbackCfg.res.payload?.data?.turnstileSiteKey).toBe("vite-fallback-key");

    // Secret configured without any site key -> exposes enabled=true, siteKey=null, and fails closed
    delete process.env.VITE_TURNSTILE_SITE_KEY;
    const misCfg = makeReqRes();
    siteSettingCtrl.getSiteSettings(misCfg.req, misCfg.res, misCfg.next);
    await new Promise((r) => setImmediate(r));
    expect(misCfg.res.payload?.data?.turnstileEnabled).toBe(true);
    expect(misCfg.res.payload?.data?.turnstileSiteKey).toBeNull();

    const blocked = makeReqRes({ customerName: "Արամ" });
    await checkoutGuard(blocked.req, blocked.res, blocked.next);
    expect(blocked.next).not.toHaveBeenCalled();
    expect(blocked.res.statusCode).toBe(403);
    expect(blocked.res.payload?.code).toBe("CAPTCHA_FAILED");
  });
});
