"use strict";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "s".repeat(48);
process.env.CSRF_SECRET = process.env.CSRF_SECRET || "c".repeat(48);
process.env.FRONTEND_URL = "https://plusminus.am";
process.env.EMAIL_FROM_EMAIL = "no-reply@plusminus.am";
process.env.REDIS_SECRET = "";
process.env.REDIS_SOCKET = "";

const DB = require("../src/models");
const Email = require("../src/utils/Email");
const sessionLib = require("../src/lib/session");
const { loginAttemptGuard } = require("../src/middleware/rateLimiter");
const authController = require("../src/controllers/auth");
const passwordResetController = require("../src/controllers/passwordReset");
const userRouter = require("../src/routes/user");
const { MAX_EMAILS_PER_HOUR } = require("../src/services/auth/passwordReset.service");
const { makeRes, runHandler, setupPasswordResetMocks } = require("./helpers/passwordResetMocks");

const { LoginAttempt, PasswordResetRequest } = DB.models;

describe("Password reset hardening (requirements 1-7)", () => {
  let state;
  const origEnv = { ...process.env };

  beforeEach(async () => {
    process.env = { ...origEnv };
    state = await setupPasswordResetMocks();
  });

  afterEach(() => {
    process.env = { ...origEnv };
    jest.restoreAllMocks();
  });

  async function attemptSignIn(email, password, ip = "198.51.100.10") {
    const req = { body: { email, password }, ip, headers: { "user-agent": "JestHardeningUA" }, time: Date.now() };
    const guardRes = makeRes();
    let guardPassed = false;
    await loginAttemptGuard("body.email")(req, guardRes, () => { guardPassed = true; });
    if (!guardPassed) return { res: guardRes, err: null };
    return runHandler(authController.signIn, req);
  }

  test("1. MFA remains mandatory after password reset", async () => {
    const enrolledAt = new Date("2026-01-01T00:00:00Z");
    state.users[0].mfaEnabledAt = enrolledAt;
    state.users[0].mfaSecret = "JBSWY3DPEHPK3PXP";
    state.users[0].mfaVerifiedAt = new Date();

    await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" }, ip: "198.51.100.10", headers: {},
    });
    const token = new URL(state.sentEmails[0].url).searchParams.get("token");
    const code = state.sentEmails[0].data.code;

    await runHandler(passwordResetController.verify, {
      body: { token, code }, ip: "198.51.100.10", headers: {},
    });
    const confirm = await runHandler(passwordResetController.confirm, {
      body: { token, password: "NewStrongPass#2026", passwordConfirm: "NewStrongPass#2026" },
      ip: "198.51.100.10", headers: {},
    });
    expect(confirm.res.statusCode).toBe(200);
    expect(state.users[0].mfaEnabledAt).toEqual(enrolledAt);
    expect(state.users[0].mfaSecret).toBe("JBSWY3DPEHPK3PXP");
    expect(state.users[0].mfaVerifiedAt).toBeNull();

    const loginRes = await attemptSignIn("admin@plusminus.am", "NewStrongPass#2026");
    expect(loginRes.res.statusCode).toBe(200);
    expect(loginRes.res.body.status).toBe("mfa_required");
    expect(loginRes.res.body.mfaToken).toBeTruthy();
    expect(sessionLib.createSessionAndSetCookies).not.toHaveBeenCalled();
  });

  test("2. New reset request invalidates previous token and code", async () => {
    await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" }, ip: "198.51.100.10", headers: {},
    });
    const token1 = new URL(state.sentEmails[0].url).searchParams.get("token");
    const code1 = state.sentEmails[0].data.code;

    state.resetRequests[0].lastSentAt = new Date(Date.now() - 61 * 1000);
    state.resetRequests[0].createdAt = new Date(Date.now() - 61 * 1000);

    await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" }, ip: "198.51.100.10", headers: {},
    });
    expect(state.sentEmails).toHaveLength(2);
    const token2 = new URL(state.sentEmails[1].url).searchParams.get("token");
    const code2 = state.sentEmails[1].data.code;
    expect(token2).not.toBe(token1);

    const oldValidate = await runHandler(passwordResetController.validate, { body: { token: token1 } });
    expect(oldValidate.err?.code).toBe("RESET_LINK_INVALID");
    const oldVerify = await runHandler(passwordResetController.verify, {
      body: { token: token1, code: code1 }, ip: "198.51.100.10", headers: {},
    });
    expect(oldVerify.err?.code).toBe("RESET_LINK_INVALID");

    if (code1 !== code2) {
      const crossVerify = await runHandler(passwordResetController.verify, {
        body: { token: token2, code: code1 }, ip: "198.51.100.10", headers: {},
      });
      expect(crossVerify.err?.code).toBe("RESET_CODE_INVALID");
    }

    const newValidate = await runHandler(passwordResetController.validate, { body: { token: token2 } });
    expect(newValidate.res.statusCode).toBe(200);
    const newVerify = await runHandler(passwordResetController.verify, {
      body: { token: token2, code: code2 }, ip: "198.51.100.10", headers: {},
    });
    expect(newVerify.res.statusCode).toBe(200);
    expect(newVerify.res.body.verified).toBe(true);
  });

  test("3. 3 failed attempts cannot permanently lock out admin or spam email", async () => {
    const adminIp = "198.51.100.10";
    await LoginAttempt.create({
      identifier: "admin@plusminus.am",
      ipAddress: adminIp,
      success: true,
      attemptedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    });

    await attemptSignIn("admin@plusminus.am", "bad1", "203.0.113.50");
    await attemptSignIn("admin@plusminus.am", "bad2", "203.0.113.50");
    const locked = await attemptSignIn("admin@plusminus.am", "bad3", "203.0.113.50");
    expect(locked.res.statusCode).toBe(429);
    expect(state.sentEmails).toHaveLength(1);

    // Another attacker IP fails 3 times while reset is active -> NO duplicate email.
    await attemptSignIn("admin@plusminus.am", "bad1", "203.0.113.51");
    await attemptSignIn("admin@plusminus.am", "bad2", "203.0.113.51");
    await attemptSignIn("admin@plusminus.am", "bad3", "203.0.113.51");
    expect(state.sentEmails).toHaveLength(1);

    // Distributed rotating-IP attack (20+ failures) still cannot lock out known admin IP.
    for (let i = 0; i < 20; i += 1) {
      await LoginAttempt.create({
        identifier: "admin@plusminus.am", ipAddress: `203.0.113.${100 + i}`, success: false,
      });
    }
    const adminLogin = await attemptSignIn("admin@plusminus.am", "CorrectPass#2026", adminIp);
    expect(adminLogin.res.statusCode).toBe(200);

    // Hourly email cap stops spam even when prior requests are superseded/consumed.
    state.resetRequests = [];
    for (let i = 0; i < MAX_EMAILS_PER_HOUR; i += 1) {
      const ts = new Date(Date.now() - (i + 2) * 60 * 1000);
      await PasswordResetRequest.create({
        userId: 1, email: "admin@plusminus.am", tokenHash: null, codeHash: null,
        consumedAt: new Date(), expiresAt: new Date(Date.now() - 1000), lastSentAt: ts, createdAt: ts,
      });
    }
    state.sentEmails = [];
    await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" }, ip: adminIp, headers: {},
    });
    expect(state.sentEmails).toHaveLength(0);
  });

  test("4. Code and link are logged ONLY when NODE_ENV === 'development'", async () => {
    Email.prototype.send.mockRestore();
    delete process.env.EMAIL_USERNAME;
    delete process.env.EMAIL_PASSWORD;
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    const user = { name: "Admin", email: "admin@plusminus.am" };
    const url = "https://plusminus.am/admin/reset-password?token=abc123";

    process.env.NODE_ENV = "test";
    expect((await new Email(user, url).sendPasswordReset("123456", 10)).deliveredVia).toBe("suppressed");
    expect(logSpy).not.toHaveBeenCalled();

    for (const env of ["production", "staging"]) {
      process.env.NODE_ENV = env;
      await expect(new Email(user, url).sendPasswordReset("123456", 10)).rejects.toMatchObject({
        code: "EMAIL_NOT_CONFIGURED", statusCode: 503,
      });
      expect(logSpy).not.toHaveBeenCalled();
    }

    process.env.NODE_ENV = "development";
    expect((await new Email(user, url).sendPasswordReset("123456", 10)).deliveredVia).toBe("console");
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy.mock.calls[0][0]).toContain("123456");
    expect(logSpy.mock.calls[0][0]).toContain(url);
  });

  test("5. Existing and non-existing email return in constant time (SMTP decoupled)", async () => {
    let releaseTimer;
    Email.prototype.send.mockImplementation(async function () {
      await new Promise((resolve) => { releaseTimer = setTimeout(resolve, 250); });
      state.sentEmails.push({ to: this.to, url: this.url });
      return { deliveredVia: "email" };
    });

    const t0 = Date.now();
    const existing = await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" }, ip: "198.51.100.10", headers: {},
    });
    const tExisting = Date.now() - t0;

    const t1 = Date.now();
    const missing = await runHandler(passwordResetController.request, {
      body: { email: "nonexistent@plusminus.am" }, ip: "198.51.100.10", headers: {},
    });
    const tMissing = Date.now() - t1;

    clearTimeout(releaseTimer);
    expect(existing.res.statusCode).toBe(200);
    expect(missing.res.statusCode).toBe(200);
    expect(existing.res.body.message).toBe(missing.res.body.message);
    expect(tExisting).toBeLessThan(240);
    expect(tMissing).toBeLessThan(240);
    expect(Math.abs(tExisting - tMissing)).toBeLessThan(60);
  });

  test("6. Reset link uses FRONTEND_URL and ignores poisoned Host / X-Forwarded-Host", async () => {
    process.env.FRONTEND_URL = "https://plusminus.am";
    await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" },
      ip: "198.51.100.10",
      headers: { host: "evil.attacker.com", "x-forwarded-host": "evil.attacker.com" },
    });
    expect(state.sentEmails).toHaveLength(1);
    expect(state.sentEmails[0].url).toMatch(/^https:\/\/plusminus\.am\/admin\/reset-password\?token=[a-f0-9]{64}$/);
    expect(state.sentEmails[0].url).not.toContain("evil.attacker.com");
  });

  test("7. Password reset API routes set Referrer-Policy: no-referrer and Cache-Control: no-store", () => {
    for (const p of ["/password-reset/request", "/password-reset/validate", "/password-reset/verify", "/password-reset/confirm"]) {
      const layer = userRouter.stack.find((l) => l.route?.path === p && l.route.methods.post);
      expect(layer).toBeDefined();
      const res = makeRes();
      const next = jest.fn();
      layer.route.stack[0].handle({}, res, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(res.headers["Referrer-Policy"]).toBe("no-referrer");
      expect(res.headers["Cache-Control"]).toBe("no-store");
    }
  });
});
