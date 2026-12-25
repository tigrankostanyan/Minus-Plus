"use strict";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "s".repeat(48);
process.env.CSRF_SECRET = process.env.CSRF_SECRET || "c".repeat(48);
process.env.REDIS_SECRET = "";
process.env.REDIS_SOCKET = "";

const request = require("supertest");
const {
  requireRole,
  requireStepUp,
  isAdminMfaMandatory,
} = require("../src/middleware/authenticate");
const { canUseAdminPrivilege } = require("../src/services/auth/authHelpers.service");
const { adminIpAllowlist } = require("../src/middleware/adminIpAllowlist");
const { isHoneypotPath, deceptionMiddleware } = require("../src/middleware/deception");
const { checkoutGuard } = require("../src/middleware/checkoutGuard");

const TEST_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";

function makeRes() {
  return {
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
}

describe("Phase 2 security middleware & headers", () => {
  const origEnv = { ...process.env };
  afterEach(() => {
    process.env = { ...origEnv };
    jest.restoreAllMocks();
  });

  test("admin MFA is optional by default even in production", () => {
    process.env.NODE_ENV = "production";
    delete process.env.REQUIRE_ADMIN_MFA;

    expect(isAdminMfaMandatory()).toBe(false);

    const req = {
      user: { id: 1, role: "admin", mfaEnabledAt: null },
      originalUrl: "/api/v1/orders",
      ip: "127.0.0.1",
      headers: {},
    };
    const roleNext = jest.fn();
    requireRole("admin")(req, makeRes(), roleNext);
    expect(roleNext).toHaveBeenCalled();

    const stepUpNext = jest.fn();
    requireStepUp(15)(req, makeRes(), stepUpNext);
    expect(stepUpNext).toHaveBeenCalled();

    expect(canUseAdminPrivilege(req)).toBe(true);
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
});
