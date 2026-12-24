"use strict";

const DB = require("../../src/models");
const Email = require("../../src/utils/Email");
const sessionLib = require("../../src/lib/session");
const sseLib = require("../../src/lib/sse");
const { hashPassword } = require("../../src/utils/password");

const { User, LoginAttempt, PasswordResetRequest } = DB.models;

function matchesAttemptedAt(value, filter) {
  if (!filter) return true;
  const ts = new Date(value).getTime();
  for (const sym of Object.getOwnPropertySymbols(filter)) {
    const cmp = new Date(filter[sym]).getTime();
    if (sym === DB.Sequelize.Op.gte && ts < cmp) return false;
    if (sym === DB.Sequelize.Op.gt && ts <= cmp) return false;
  }
  return true;
}

function makeRes() {
  return {
    statusCode: 200,
    body: null,
    headersSent: false,
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    cookie() {},
    clearCookie() {},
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

function runHandler(handler, req) {
  return new Promise((resolve) => {
    const res = makeRes();
    let settled = false;
    const done = (err) => {
      if (settled) return;
      settled = true;
      resolve({ res, err });
    };
    const origJson = res.json.bind(res);
    res.json = (payload) => {
      origJson(payload);
      done(null);
      return res;
    };
    handler(req, res, done);
  });
}

async function setupPasswordResetMocks() {
  const adminHash = await hashPassword("CorrectPass#2026");
  let nextId = 1;
  const state = {
    users: [
      {
        id: 1,
        name: "Admin User",
        email: "admin@plusminus.am",
        role: "admin",
        password: adminHash,
        disabledAt: null,
        deleted: false,
        mfaEnabledAt: null,
        mfaSecret: null,
        mfaVerifiedAt: null,
        sessionVersion: 0,
        async save() {
          if (!String(this.password).startsWith("$argon2id$")) {
            this.password = await hashPassword(this.password);
          }
          this.sessionVersion += 1;
          return this;
        },
        toJSON() {
          return { id: this.id, name: this.name, email: this.email, role: this.role };
        },
      },
      {
        id: 2,
        name: "Regular User",
        email: "user@plusminus.am",
        role: "user",
        password: adminHash,
        disabledAt: null,
        deleted: false,
      },
    ],
    attempts: [],
    resetRequests: [],
    sentEmails: [],
  };

  const makeResetRecord = (row) => ({
    ...row,
    async save() {
      const idx = state.resetRequests.findIndex((r) => r.id === this.id);
      if (idx >= 0) state.resetRequests[idx] = this;
      return this;
    },
    async update(values) {
      Object.assign(this, values);
      return this;
    },
    async destroy() {
      state.resetRequests = state.resetRequests.filter((r) => r.id !== this.id);
    },
  });

  jest.spyOn(User, "findOne").mockImplementation(async ({ where }) => (
    state.users.find(
      (u) => (!where.email || u.email === where.email) && (!where.role || u.role === where.role),
    ) || null
  ));
  jest.spyOn(User, "findByPk").mockImplementation(async (id) => (
    state.users.find((u) => u.id === id) || null
  ));

  jest.spyOn(LoginAttempt, "create").mockImplementation(async (row) => {
    const entry = { id: nextId++, ...row, attemptedAt: row.attemptedAt || new Date() };
    state.attempts.push(entry);
    return entry;
  });
  jest.spyOn(LoginAttempt, "findOne").mockImplementation(async ({ where }) => (
    state.attempts
      .filter((a) => {
        if (where.identifier && a.identifier !== where.identifier) return false;
        if (where.success !== undefined && a.success !== where.success) return false;
        if (where.ipAddress && a.ipAddress !== where.ipAddress) return false;
        return matchesAttemptedAt(a.attemptedAt, where.attemptedAt);
      })
      .sort((a, b) => b.attemptedAt - a.attemptedAt)[0] || null
  ));
  jest.spyOn(LoginAttempt, "count").mockImplementation(async ({ where }) => (
    state.attempts.filter((a) => {
      if (where.identifier && a.identifier !== where.identifier) return false;
      if (where.success !== undefined && a.success !== where.success) return false;
      if (where.ipAddress && a.ipAddress !== where.ipAddress) return false;
      return matchesAttemptedAt(a.attemptedAt, where.attemptedAt);
    }).length
  ));
  jest.spyOn(LoginAttempt, "destroy").mockImplementation(async ({ where }) => {
    const before = state.attempts.length;
    state.attempts = state.attempts.filter(
      (a) => !(a.identifier === where.identifier && a.success === where.success),
    );
    return before - state.attempts.length;
  });

  jest.spyOn(PasswordResetRequest, "destroy").mockImplementation(async ({ where }) => {
    const before = state.resetRequests.length;
    state.resetRequests = state.resetRequests.filter((r) => {
      if (where.userId !== undefined && r.userId !== where.userId) return true;
      if (where.consumedAt === null && r.consumedAt !== null) return true;
      return false;
    });
    return before - state.resetRequests.length;
  });
  jest.spyOn(PasswordResetRequest, "create").mockImplementation(async (row) => {
    const rec = makeResetRecord({
      id: nextId++,
      consumedAt: null,
      verifiedAt: null,
      attempts: 0,
      createdAt: new Date(),
      ...row,
    });
    state.resetRequests.push(rec);
    return rec;
  });
  jest.spyOn(PasswordResetRequest, "findOne").mockImplementation(async ({ where }) => (
    state.resetRequests
      .filter((r) => {
        if (where.userId !== undefined && r.userId !== where.userId) return false;
        if (where.consumedAt === null && r.consumedAt !== null) return false;
        if (where.tokenHash && r.tokenHash !== where.tokenHash) return false;
        return true;
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null
  ));
  jest.spyOn(PasswordResetRequest, "findByPk").mockImplementation(async (id) => (
    state.resetRequests.find((r) => r.id === id) || null
  ));
  jest.spyOn(PasswordResetRequest, "count").mockImplementation(async ({ where }) => (
    state.resetRequests.filter((r) => {
      if (where.userId !== undefined && r.userId !== where.userId) return false;
      if (where.consumedAt === null && r.consumedAt !== null) return false;
      return matchesAttemptedAt(r.lastSentAt, where.lastSentAt);
    }).length
  ));
  jest.spyOn(PasswordResetRequest, "update").mockImplementation(async (values, { where }) => {
    let count = 0;
    for (const r of state.resetRequests) {
      if (where.id !== undefined && r.id !== where.id) continue;
      if (where.userId !== undefined && r.userId !== where.userId) continue;
      if (where.consumedAt === null && r.consumedAt !== null) continue;
      if (where.verifiedAt === null && r.verifiedAt !== null) continue;
      if (where.attempts && where.attempts[DB.Sequelize.Op.lt] !== undefined) {
        if (r.attempts >= where.attempts[DB.Sequelize.Op.lt]) continue;
      }
      if (!matchesAttemptedAt(r.expiresAt, where.expiresAt)) continue;
      for (const [k, v] of Object.entries(values)) {
        if (k === "attempts" && v && typeof v === "object" && String(v.val || "").includes("attempts + 1")) {
          r.attempts += 1;
        } else {
          r[k] = v;
        }
      }
      count += 1;
    }
    return [count];
  });

  jest.spyOn(Email.prototype, "send").mockImplementation(async function (template, subject) {
    state.sentEmails.push({
      to: this.to,
      template,
      subject,
      url: this.url,
      data: { ...this.data },
    });
    return { deliveredVia: "email" };
  });
  jest.spyOn(sessionLib, "revokeAllUserSessions").mockResolvedValue(undefined);
  jest.spyOn(sessionLib, "createSessionAndSetCookies").mockResolvedValue(undefined);
  jest.spyOn(sessionLib, "clearSessionCookies").mockImplementation(() => {});
  jest.spyOn(sseLib, "closeAdminOrderClientsForUser").mockImplementation(() => {});

  return state;
}

module.exports = { makeRes, runHandler, setupPasswordResetMocks };
