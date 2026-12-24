"use strict";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "s".repeat(48);
process.env.CSRF_SECRET = process.env.CSRF_SECRET || "c".repeat(48);
process.env.FRONTEND_URL = "http://localhost:5000";
process.env.EMAIL_FROM_EMAIL = "no-reply@plusminus.am";
process.env.REDIS_SECRET = "";
process.env.REDIS_SOCKET = "";

const crypto = require("crypto");
const DB = require("../src/models");
const sessionLib = require("../src/lib/session");
const sseLib = require("../src/lib/sse");
const { loginAttemptGuard } = require("../src/middleware/rateLimiter");
const authController = require("../src/controllers/auth");
const passwordResetController = require("../src/controllers/passwordReset");
const { verifyPassword } = require("../src/utils/password");
const {
  makeRes,
  runHandler,
  setupPasswordResetMocks,
} = require("./helpers/passwordResetMocks");

const { PasswordResetRequest } = DB.models;

describe("Admin password reset flow (3-failure trigger & 10-min DB link)", () => {
  let state;

  beforeEach(async () => {
    state = await setupPasswordResetMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function attemptSignIn(email, password, ip = "127.0.0.1") {
    const req = {
      body: { email, password },
      ip,
      headers: { "user-agent": "JestTestUA" },
      time: Date.now(),
    };
    const guardRes = makeRes();
    let guardPassed = false;
    await loginAttemptGuard("body.email")(req, guardRes, () => {
      guardPassed = true;
    });
    if (!guardPassed) return { res: guardRes, err: null };
    return runHandler(authController.signIn, req);
  }

  test("3 failed admin logins trigger 10-min DB reset request and email; 4th is blocked", async () => {
    const r1 = await attemptSignIn("admin@plusminus.am", "wrong1");
    expect(r1.err?.statusCode).toBe(401);
    expect(state.sentEmails).toHaveLength(0);

    const r2 = await attemptSignIn("admin@plusminus.am", "wrong2");
    expect(r2.err?.statusCode).toBe(401);
    expect(state.sentEmails).toHaveLength(0);

    const r3 = await attemptSignIn("admin@plusminus.am", "wrong3");
    expect(r3.err).toBeNull();
    expect(r3.res.statusCode).toBe(429);
    expect(r3.res.body.code).toBe("LOGIN_LOCKED_RESET_SENT");
    expect(r3.res.body.resetSent).toBe(true);
    expect(state.sentEmails).toHaveLength(1);
    expect(state.sentEmails[0].to).toBe("admin@plusminus.am");
    expect(state.sentEmails[0].template).toBe("resetPassword");
    expect(state.sentEmails[0].data.code).toMatch(/^\d{6}$/);
    expect(state.sentEmails[0].url).toContain("http://localhost:5000/admin/reset-password?token=");
    expect(state.resetRequests).toHaveLength(1);
    const ttlMs = new Date(state.resetRequests[0].expiresAt).getTime() - Date.now();
    expect(ttlMs).toBeGreaterThan(9 * 60 * 1000);
    expect(ttlMs).toBeLessThanOrEqual(10 * 60 * 1000 + 2000);

    const r4 = await attemptSignIn("admin@plusminus.am", "CorrectPass#2026");
    expect(r4.res.statusCode).toBe(429);
    expect(r4.res.body.error).toBe("too_many_attempts");
    expect(state.sentEmails).toHaveLength(1);
  });

  test("3 failed logins for unknown or non-admin email return 429 without sending email", async () => {
    for (const email of ["nobody@plusminus.am", "user@plusminus.am"]) {
      const r1 = await attemptSignIn(email, "bad1");
      const r2 = await attemptSignIn(email, "bad2");
      const r3 = await attemptSignIn(email, "bad3");
      expect(r1.err?.statusCode).toBe(401);
      expect(r2.err?.statusCode).toBe(401);
      expect(r3.res.statusCode).toBe(429);
      expect(r3.res.body.code).toBe("LOGIN_LOCKED_RESET_SENT");
    }
    expect(state.sentEmails).toHaveLength(0);
    expect(state.resetRequests).toHaveLength(0);
  });

  test("full validate -> verify code -> confirm password -> clears lockout & blocks replay", async () => {
    await attemptSignIn("admin@plusminus.am", "bad1");
    await attemptSignIn("admin@plusminus.am", "bad2");
    await attemptSignIn("admin@plusminus.am", "bad3");

    const rawToken = new URL(state.sentEmails[0].url).searchParams.get("token");
    const otpCode = state.sentEmails[0].data.code;

    const earlyConfirm = await runHandler(passwordResetController.confirm, {
      body: { token: rawToken, password: "NewStrongPass#2026", passwordConfirm: "NewStrongPass#2026" },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(earlyConfirm.err?.code).toBe("RESET_CODE_NOT_VERIFIED");

    const validated = await runHandler(passwordResetController.validate, {
      body: { token: rawToken },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(validated.res.statusCode).toBe(200);
    expect(validated.res.body.verified).toBe(false);
    expect(validated.res.body.remainingSeconds).toBeGreaterThan(500);

    const badCode = otpCode === "000000" ? "111111" : "000000";
    const wrongVerify = await runHandler(passwordResetController.verify, {
      body: { token: rawToken, code: badCode },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(wrongVerify.err?.code).toBe("RESET_CODE_INVALID");

    const okVerify = await runHandler(passwordResetController.verify, {
      body: { token: rawToken, code: otpCode },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(okVerify.res.statusCode).toBe(200);
    expect(okVerify.res.body.verified).toBe(true);
    expect(state.resetRequests[0].codeHash).toBeNull();
    expect(state.resetRequests[0].verifiedAt).toBeTruthy();

    const mismatch = await runHandler(passwordResetController.confirm, {
      body: { token: rawToken, password: "NewStrongPass#2026", passwordConfirm: "OtherPass#2026" },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(mismatch.err?.code).toBe("PASSWORD_MISMATCH");

    const weak = await runHandler(passwordResetController.confirm, {
      body: { token: rawToken, password: "password123", passwordConfirm: "password123" },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(weak.err?.code).toBe("WEAK_PASSWORD");

    const okConfirm = await runHandler(passwordResetController.confirm, {
      body: { token: rawToken, password: "NewStrongPass#2026", passwordConfirm: "NewStrongPass#2026" },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(okConfirm.res.statusCode).toBe(200);
    expect(await verifyPassword("NewStrongPass#2026", state.users[0].password)).toBe(true);
    expect(sessionLib.revokeAllUserSessions).toHaveBeenCalledWith(1, "password_changed");
    expect(sseLib.closeAdminOrderClientsForUser).toHaveBeenCalledWith(1);
    expect(state.attempts.filter((a) => !a.success)).toHaveLength(0);

    const replay = await runHandler(passwordResetController.validate, {
      body: { token: rawToken },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(replay.err?.code).toBe("RESET_LINK_INVALID");
  });

  test("expired and consumed tokens return 410; invalid token returns 400; 5 wrong codes lock token", async () => {
    const rawExpired = crypto.randomBytes(32).toString("hex");
    await PasswordResetRequest.create({
      userId: 1,
      email: "admin@plusminus.am",
      tokenHash: crypto.createHash("sha256").update(rawExpired).digest("hex"),
      codeHash: "x",
      expiresAt: new Date(Date.now() - 1000),
      lastSentAt: new Date(Date.now() - 11 * 60 * 1000),
      triggerReason: "failed_login",
    });
    const expiredRes = await runHandler(passwordResetController.validate, {
      body: { token: rawExpired },
    });
    expect(expiredRes.err?.statusCode).toBe(410);
    expect(expiredRes.err?.code).toBe("RESET_LINK_EXPIRED");

    const rawUsed = crypto.randomBytes(32).toString("hex");
    await PasswordResetRequest.create({
      userId: 1,
      email: "admin@plusminus.am",
      tokenHash: crypto.createHash("sha256").update(rawUsed).digest("hex"),
      codeHash: null,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      consumedAt: new Date(),
      lastSentAt: new Date(),
      triggerReason: "failed_login",
    });
    const usedRes = await runHandler(passwordResetController.validate, {
      body: { token: rawUsed },
    });
    expect(usedRes.err?.statusCode).toBe(410);
    expect(usedRes.err?.code).toBe("RESET_LINK_USED");

    const badRes = await runHandler(passwordResetController.validate, {
      body: { token: "not-a-valid-token" },
    });
    expect(badRes.err?.statusCode).toBe(400);
    expect(badRes.err?.code).toBe("RESET_LINK_INVALID");

    const manualUnknown = await runHandler(passwordResetController.request, {
      body: { email: "missing@plusminus.am" },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(manualUnknown.res.statusCode).toBe(200);
    expect(state.sentEmails).toHaveLength(0);

    const manualAdmin1 = await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" },
      ip: "127.0.0.1",
      headers: {},
    });
    const manualAdmin2 = await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(manualAdmin1.res.statusCode).toBe(200);
    expect(manualAdmin2.res.statusCode).toBe(200);
    expect(state.sentEmails).toHaveLength(1);

    const lockToken = new URL(state.sentEmails[0].url).searchParams.get("token");
    const wrongCode = state.sentEmails[0].data.code === "000000" ? "999999" : "000000";
    for (let i = 0; i < 4; i += 1) {
      const r = await runHandler(passwordResetController.verify, {
        body: { token: lockToken, code: wrongCode },
        ip: "127.0.0.1",
        headers: {},
      });
      expect(r.err?.statusCode).toBe(400);
      expect(r.err?.code).toBe("RESET_CODE_INVALID");
    }
    const fifth = await runHandler(passwordResetController.verify, {
      body: { token: lockToken, code: wrongCode },
      ip: "127.0.0.1",
      headers: {},
    });
    expect(fifth.err?.statusCode).toBe(429);
    expect(fifth.err?.code).toBe("RESET_CODE_LOCKED");
  });
});
