"use strict";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "s".repeat(48);
process.env.CSRF_SECRET = process.env.CSRF_SECRET || "c".repeat(48);
process.env.REDIS_SECRET = "";
process.env.REDIS_SOCKET = "";

const request = require("supertest");
const { ARGON2_PARAMS, needsRehash, hashPassword, verifyPassword } = require("../src/utils/password");
const { requireRole, requireStepUp } = require("../src/middleware/authenticate");
const { adminIpAllowlist } = require("../src/middleware/adminIpAllowlist");
const { isHoneypotPath, deceptionMiddleware } = require("../src/middleware/deception");
const { checkoutGuard } = require("../src/middleware/checkoutGuard");
const {
  encryptPii,
  decryptPii,
  blindIndex,
  isPiiEncryptionEnabled,
} = require("../src/lib/piiCrypto");

const TEST_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";

function makeRes() {
  const res = {
    statusCode: 200,
    body: null,
    headersSent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      this.headersSent = true;
      return this;
    },
  };
  return res;
}

describe("Phase 2 security controls", () => {
  const origEnv = { ...process.env };
  afterEach(() => {
    process.env = { ...origEnv };
    jest.restoreAllMocks();
  });

  test("Argon2id meets OWASP >=64MiB and time >=3 and flags weak hashes for rehash", async () => {
    expect(ARGON2_PARAMS.memoryCost).toBeGreaterThanOrEqual(65536);
    expect(ARGON2_PARAMS.timeCost).toBeGreaterThanOrEqual(3);
    expect(needsRehash("$argon2id$v=19$m=19456,t=2,p=1$salt$hash")).toBe(true);
    expect(needsRehash("$argon2id$v=19$m=65536,t=3,p=1$salt$hash")).toBe(false);

    const hash = await hashPassword("StrongPass#2026");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword("StrongPass#2026", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });

  test("mandatory admin MFA blocks admin without MFA except enrollment/logout paths", () => {
    process.env.REQUIRE_ADMIN_MFA = "true";
    const mw = requireRole("admin");

    const blockedReq = {
      user: { id: 1, role: "admin", mfaEnabledAt: null },
      originalUrl: "/api/v1/orders",
      ip: "127.0.0.1",
      headers: {},
    };
    const blockedRes = makeRes();
    const next1 = jest.fn();
    mw(blockedReq, blockedRes, next1);
    expect(next1).not.toHaveBeenCalled();
    expect(blockedRes.statusCode).toBe(403);
    expect(blockedRes.body.error).toBe("mfa_enrollment_required");

    const exemptReq = {
      user: { id: 1, role: "admin", mfaEnabledAt: null },
      originalUrl: "/api/v1/user/mfa/enroll",
      ip: "127.0.0.1",
      headers: {},
    };
    const exemptRes = makeRes();
    const next2 = jest.fn();
    mw(exemptReq, exemptRes, next2);
    expect(next2).toHaveBeenCalled();

    const stepUpRes = makeRes();
    const next3 = jest.fn();
    requireStepUp(15)(blockedReq, stepUpRes, next3);
    expect(next3).not.toHaveBeenCalled();
    expect(stepUpRes.statusCode).toBe(403);
  });

  test("adminIpAllowlist enforces allowlist with IPv4-mapped IPv6 normalization", () => {
    process.env.ADMIN_IP_ALLOWLIST = "203.0.113.10, 198.51.100.5";

    const okNext = jest.fn();
    adminIpAllowlist(
      { ip: "::ffff:203.0.113.10", headers: {}, originalUrl: "/api/v1/orders" },
      makeRes(),
      okNext,
    );
    expect(okNext).toHaveBeenCalled();

    const denyRes = makeRes();
    const denyNext = jest.fn();
    adminIpAllowlist(
      { ip: "192.0.2.99", headers: {}, originalUrl: "/api/v1/orders" },
      denyRes,
      denyNext,
    );
    expect(denyNext).not.toHaveBeenCalled();
    expect(denyRes.statusCode).toBe(403);
    expect(denyRes.body.error).toBe("admin_ip_forbidden");
  });

  test("deceptionMiddleware detects honeypot paths and respects SECURITY_IP_ALLOWLIST", () => {
    expect(isHoneypotPath("/wp-login.php")).toBe(true);
    expect(isHoneypotPath("/.env")).toBe(true);
    expect(isHoneypotPath("/phpmyadmin/index.php")).toBe(true);
    expect(isHoneypotPath("/admin")).toBe(true);
    expect(isHoneypotPath("/api/v1/products")).toBe(false);

    process.env.SECURITY_IP_ALLOWLIST = "198.51.100.7";
    const res = makeRes();
    const next = jest.fn();
    deceptionMiddleware(
      { path: "/wp-login.php", method: "GET", ip: "198.51.100.7", headers: {}, correlationId: "cid-1" },
      res,
      next,
    );
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(404);
  });

  test("checkoutGuard blocks honeypot submissions and validates Turnstile when configured", async () => {
    const botRes = makeRes();
    const botNext = jest.fn();
    await checkoutGuard(
      { body: { website: "http://spam.example" }, ip: "127.0.0.1", headers: {} },
      botRes,
      botNext,
    );
    expect(botNext).not.toHaveBeenCalled();
    expect(botRes.statusCode).toBe(400);

    process.env.TURNSTILE_SECRET_KEY = "test-turnstile-secret";
    const missingTokenRes = makeRes();
    await checkoutGuard(
      { body: {}, ip: "127.0.0.1", headers: {} },
      missingTokenRes,
      jest.fn(),
    );
    expect(missingTokenRes.statusCode).toBe(403);

    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ success: true }) }));
    const passNext = jest.fn();
    await checkoutGuard(
      { body: { turnstileToken: "valid-token" }, ip: "127.0.0.1", headers: {} },
      makeRes(),
      passNext,
    );
    expect(passNext).toHaveBeenCalled();
  });

  test("piiCrypto encrypts/decrypts UTF-8 PII, detects tampering, and builds blind index", () => {
    process.env.PII_ENCRYPTION_KEY = "0123456789abcdef".repeat(4);
    expect(isPiiEncryptionEnabled()).toBe(true);

    const plain = "Արթիկ, Աբովյան 12 · 091234567";
    const cipher = encryptPii(plain);
    expect(cipher.startsWith("enc:v1:")).toBe(true);
    expect(cipher).not.toContain("091234567");
    expect(decryptPii(cipher)).toBe(plain);

    // Tampered auth tag must fail authentication
    const parts = cipher.split(":");
    parts[3] = "0".repeat(32);
    expect(() => decryptPii(parts.join(":"))).toThrow();

    // Legacy plaintext passes through transparently
    expect(decryptPii("091000000")).toBe("091000000");

    const idx1 = blindIndex("091234567");
    const idx2 = blindIndex(" 091234567 ");
    expect(idx1).toHaveLength(64);
    expect(idx1).toBe(idx2);
  });

  test("API app sets X-Request-Id and Permissions-Policy and traps honeypot routes", async () => {
    const app = require("../app");
    const res = await request(app)
      .get("/wp-login.php")
      .set("User-Agent", TEST_UA);
    expect(res.status).toBe(404);
    expect(res.headers["x-request-id"]).toBeTruthy();
    expect(res.headers["permissions-policy"]).toContain("camera=()");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  test("User.mfaSecret encrypts at rest when PII_ENCRYPTION_KEY is set and fails closed in production without key", () => {
    const DB = require("../src/models");
    const { User } = DB.models;

    process.env.PII_ENCRYPTION_KEY = "0123456789abcdef".repeat(4);
    const u = User.build({ name: "Admin", email: "a@example.com", password: "x" });
    u.mfaSecret = "JBSWY3DPEHPK3PXP";
    const storedRaw = u.getDataValue("mfaSecret");
    expect(storedRaw.startsWith("enc:v1:")).toBe(true);
    expect(storedRaw).not.toContain("JBSWY3DPEHPK3PXP");
    expect(u.mfaSecret).toBe("JBSWY3DPEHPK3PXP");

    delete process.env.PII_ENCRYPTION_KEY;
    process.env.NODE_ENV = "production";
    const uProd = User.build({ name: "Admin", email: "b@example.com", password: "x" });
    expect(() => {
      uProd.mfaSecret = "JBSWY3DPEHPK3PXP";
    }).toThrow(/PII_ENCRYPTION_KEY/);
  });

  test("verifyAndConsumeTotp blocks concurrent/duplicate TOTP replay atomically", async () => {
    const redis = require("../src/utils/redisClient");
    const totp = require("../src/utils/totp");
    const { verifyAndConsumeTotp } = require("../src/controllers/mfa");
    await redis.flushAll();

    const secret = totp.generateSecret();
    const code = totp.totp(secret);
    const fakeUser = { id: 999, mfaSecret: secret };

    const [r1, r2] = await Promise.all([
      verifyAndConsumeTotp(fakeUser, code),
      verifyAndConsumeTotp(fakeUser, code),
    ]);
    const validCount = [r1, r2].filter((r) => r.valid).length;
    const replayCount = [r1, r2].filter((r) => r.reason === "replayed").length;
    expect(validCount).toBe(1);
    expect(replayCount).toBe(1);
  });

  test("notify blocks CallMeBot in production and validates Telegram bot token format", async () => {
    const { sendWhatsAppMessage, sendTelegramMessage } = require("../src/utils/notify");
    process.env.NODE_ENV = "production";
    await expect(
      sendWhatsAppMessage("test", {
        provider: "callmebot",
        callmebotPhone: "+37491234567",
        callmebotApiKey: "secret",
      }),
    ).rejects.toThrow(/CallMeBot is disabled in production/);

    await expect(
      sendTelegramMessage("test", {
        botToken: "bad/token/../inject",
        chatId: "12345",
      }),
    ).rejects.toThrow(/Invalid Telegram bot token format/);
  });

  test("mandatory admin MFA does not exempt prefix-colliding paths like /api/v1/user/menu", () => {
    process.env.REQUIRE_ADMIN_MFA = "true";
    const mw = requireRole("admin");

    const res = makeRes();
    const next = jest.fn();
    mw(
      {
        user: { id: 1, role: "admin", mfaEnabledAt: null },
        originalUrl: "/api/v1/user/menu",
        ip: "127.0.0.1",
        headers: {},
      },
      res,
      next,
    );
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
    expect(res.body.error).toBe("mfa_enrollment_required");
  });

  test("global error handler preserves Error.name in production for Sequelize errors", () => {
    const errorHandler = require("../src/controllers/error");
    process.env.NODE_ENV = "production";
    const err = new Error("duplicate");
    err.name = "SequelizeUniqueConstraintError";
    err.errors = [{ path: "email" }];

    const res = makeRes();
    errorHandler(
      err,
      { originalUrl: "/api/v1/user/test", method: "POST", path: "/test", correlationId: "cid-2" },
      res,
      jest.fn(),
    );
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toContain("email already exists");
  });

  test("Order model encrypts phone/address/locationResolvedAddress at rest and computes consistent phoneBlindIndex", () => {
    const DB = require("../src/models");
    const { Order } = DB.models;

    process.env.PII_ENCRYPTION_KEY = "fedcba9876543210".repeat(4);

    const o1 = Order.build({
      orderNumber: "PM-100001",
      customerName: "Արամ Պետրոսյան",
      phone: "+374 91 23 45 67",
      address: "Արթիկ, Աբովյան 12",
      locationResolvedAddress: "Abovyan 12, Artik, Armenia",
    });
    const o2 = Order.build({
      orderNumber: "PM-100002",
      customerName: "Արամ Պետրոսյան",
      phone: "091234567",
      address: "Արթիկ, Աբովյան 12",
    });

    // Stored raw values are encrypted
    expect(o1.getDataValue("phone").startsWith("enc:v1:")).toBe(true);
    expect(o1.getDataValue("address").startsWith("enc:v1:")).toBe(true);
    expect(o1.getDataValue("locationResolvedAddress").startsWith("enc:v1:")).toBe(true);
    expect(o1.getDataValue("phone")).not.toContain("91 23 45 67");
    expect(o1.getDataValue("address")).not.toContain("Աբովյան");

    // Getters transparently decrypt
    expect(o1.phone).toBe("+374 91 23 45 67");
    expect(o1.address).toBe("Արթիկ, Աբովյան 12");
    expect(o1.locationResolvedAddress).toBe("Abovyan 12, Artik, Armenia");

    // Blind index matches across equivalent Armenian phone formats
    expect(o1.phoneBlindIndex).toHaveLength(64);
    expect(o1.phoneBlindIndex).toBe(o2.phoneBlindIndex);

    // Random IV means two orders with the same address have different ciphertexts
    expect(o1.getDataValue("address")).not.toBe(o2.getDataValue("address"));
  });
});
