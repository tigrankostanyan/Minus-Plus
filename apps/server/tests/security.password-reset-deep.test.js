"use strict";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "s".repeat(48);
process.env.CSRF_SECRET = process.env.CSRF_SECRET || "c".repeat(48);
process.env.FRONTEND_URL = "https://plusminus.am";
process.env.EMAIL_FROM_EMAIL = "no-reply@plusminus.am";
process.env.REDIS_SECRET = "";
process.env.REDIS_SOCKET = "";

const Email = require("../src/utils/Email");
const sessionLib = require("../src/lib/session");
const security = require("../src/security");
const passwordResetController = require("../src/controllers/passwordReset");
const { invalidatePendingResetsForUser } = require("../src/services/auth/passwordReset.service");
const { MAX_PASSWORD_LENGTH } = require("../src/utils/password");
const { runHandler, setupPasswordResetMocks } = require("./helpers/passwordResetMocks");

describe("Password reset deep security audit", () => {
  let state;

  beforeEach(async () => {
    state = await setupPasswordResetMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("1. Concurrent verify race cannot bypass MAX_CODE_ATTEMPTS (5)", async () => {
    await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" },
      ip: "198.51.100.10",
      headers: {},
    });
    const token = new URL(state.sentEmails[0].url).searchParams.get("token");
    const wrongCode = state.sentEmails[0].data.code === "000000" ? "999999" : "000000";

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        runHandler(passwordResetController.verify, {
          body: { token, code: wrongCode },
          ip: "198.51.100.10",
          headers: {},
        }),
      ),
    );
    const invalidCodeCount = results.filter((r) => r.err?.code === "RESET_CODE_INVALID").length;
    const lockedCount = results.filter((r) => r.err?.code === "RESET_CODE_LOCKED").length;
    const successCount = results.filter((r) => !r.err && r.res.statusCode === 200).length;
    expect(successCount).toBe(0);
    expect(state.resetRequests[0].attempts).toBe(5);
    expect(invalidCodeCount + lockedCount).toBe(10);
    expect(lockedCount).toBeGreaterThanOrEqual(6);
    expect(state.resetRequests[0].consumedAt).toBeTruthy();
  });

  test("2. Email change mismatches/invalidates prior reset token", async () => {
    await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" },
      ip: "198.51.100.10",
      headers: {},
    });
    const token = new URL(state.sentEmails[0].url).searchParams.get("token");

    // Simulate admin email changed without explicit helper call: email mismatch blocks token.
    state.users[0].email = "newadmin@plusminus.am";
    const mismatchRes = await runHandler(passwordResetController.validate, {
      body: { token },
    });
    expect(mismatchRes.err?.code).toBe("RESET_LINK_INVALID");

    // Reset back and verify invalidatePendingResetsForUser wipes pending token/code.
    state.users[0].email = "admin@plusminus.am";
    await invalidatePendingResetsForUser(1);
    const wipedRes = await runHandler(passwordResetController.validate, {
      body: { token },
    });
    expect(wipedRes.err?.code).toBe("RESET_LINK_INVALID");
    expect(state.resetRequests[0].tokenHash).toBeNull();
    expect(state.resetRequests[0].codeHash).toBeNull();
  });

  test("3. SMTP header injection and multi-recipient emails are rejected", async () => {
    for (const badEmail of [
      "admin@plusminus.am, evil@attacker.com",
      "admin@plusminus.am\r\nBcc: evil@attacker.com",
      "admin@plusminus.am;evil@attacker.com",
      "Admin <admin@plusminus.am>",
    ]) {
      expect(() => new Email({ name: "Admin", email: badEmail })).toThrow(/Անվավեր ստացողի էլ․ հասցե/);
      const res = await runHandler(passwordResetController.request, {
        body: { email: badEmail },
        ip: "198.51.100.10",
        headers: {},
      });
      expect(res.err?.code).toBe("INVALID_EMAIL");
      expect(res.err?.statusCode).toBe(400);
    }
    expect(state.sentEmails).toHaveLength(0);
  });

  test("4. XSS sanitizer preserves passwordConfirm, token, and code verbatim", async () => {
    await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" },
      ip: "198.51.100.10",
      headers: {},
    });
    const token = new URL(state.sentEmails[0].url).searchParams.get("token");
    const code = state.sentEmails[0].data.code;
    const complexPass = "My<Strong>&Pass2026!";

    const req = {
      path: "/api/v1/user/password-reset/verify",
      body: { token, code, password: complexPass, passwordConfirm: complexPass },
      query: {},
    };
    security.xss(req, {}, () => {});
    expect(req.body.password).toBe(complexPass);
    expect(req.body.passwordConfirm).toBe(complexPass);
    expect(req.body.token).toBe(token);
    expect(req.body.code).toBe(code);

    await runHandler(passwordResetController.verify, {
      body: { token: req.body.token, code: req.body.code },
      ip: "198.51.100.10",
      headers: {},
    });
    const confirm = await runHandler(passwordResetController.confirm, {
      body: req.body,
      ip: "198.51.100.10",
      headers: {},
    });
    expect(confirm.res.statusCode).toBe(200);
  });

  test("5. Overlong password (>128 chars) is rejected before Argon2id hashing", async () => {
    await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" },
      ip: "198.51.100.10",
      headers: {},
    });
    const token = new URL(state.sentEmails[0].url).searchParams.get("token");
    const code = state.sentEmails[0].data.code;

    await runHandler(passwordResetController.verify, {
      body: { token, code },
      ip: "198.51.100.10",
      headers: {},
    });
    const tooLong = "A".repeat(MAX_PASSWORD_LENGTH + 10);
    const res = await runHandler(passwordResetController.confirm, {
      body: { token, password: tooLong, passwordConfirm: tooLong },
      ip: "198.51.100.10",
      headers: {},
    });
    expect(res.err?.statusCode).toBe(400);
    expect(res.err?.code).toBe("WEAK_PASSWORD");
  });

  test("6. Browser session cookies are cleared on successful password reset", async () => {
    await runHandler(passwordResetController.request, {
      body: { email: "admin@plusminus.am" },
      ip: "198.51.100.10",
      headers: {},
    });
    const token = new URL(state.sentEmails[0].url).searchParams.get("token");
    const code = state.sentEmails[0].data.code;

    await runHandler(passwordResetController.verify, {
      body: { token, code },
      ip: "198.51.100.10",
      headers: {},
    });
    const confirm = await runHandler(passwordResetController.confirm, {
      body: { token, password: "NewStrongPass#2026", passwordConfirm: "NewStrongPass#2026" },
      ip: "198.51.100.10",
      headers: {},
    });
    expect(confirm.res.statusCode).toBe(200);
    expect(sessionLib.clearSessionCookies).toHaveBeenCalledTimes(1);
  });
});
