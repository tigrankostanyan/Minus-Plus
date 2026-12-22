"use strict";

const mockFindSessionByPk = jest.fn();
const mockFindUserByPk = jest.fn();

jest.mock("../src/models", () => ({
  models: {
    OAuthSession: {
      findByPk: (...args) => mockFindSessionByPk(...args),
    },
    User: {
      findByPk: (...args) => mockFindUserByPk(...args),
    },
  },
}));

jest.mock("../src/utils/redisClient", () => ({
  del: jest.fn(async () => {}),
  expire: jest.fn(async () => {}),
}));

const { EventEmitter } = require("events");
const sse = require("../src/lib/sse");
const { revalidateSession, IDLE_TIMEOUT_MS } = require("../src/lib/session");

function makeMockStream() {
  const req = new EventEmitter();
  req.oauthSession = { _id: 55 };
  req.clearTimeout = jest.fn();
  req.setTimeout = jest.fn();

  const res = new EventEmitter();
  res.writableEnded = false;
  res.chunks = [];
  res.setHeader = jest.fn();
  res.flushHeaders = jest.fn();
  res.setTimeout = jest.fn();
  res.write = jest.fn((chunk) => {
    res.chunks.push(String(chunk));
  });
  res.end = jest.fn(() => {
    res.writableEnded = true;
  });
  return { req, res };
}

afterEach(() => {
  sse.closeAllClients();
  jest.clearAllMocks();
});

describe("SEC-04: SSE admin session revalidation", () => {
  it("keeps admin SSE connection open when session is valid and user is still admin", async () => {
    const { req, res } = makeMockStream();
    sse.registerAdminOrderClient(10, res, req);
    expect(sse.clientCount()).toBe(1);

    mockFindSessionByPk.mockResolvedValue({
      id: 55,
      userId: 10,
      isValid: true,
      expiresAt: new Date(Date.now() + 60_000),
      lastUsedAt: new Date(),
    });
    mockFindUserByPk.mockResolvedValue({
      id: 10,
      role: "admin",
      disabledAt: null,
      deleted: false,
    });

    await sse.revalidateAdminClients();

    expect(res.end).not.toHaveBeenCalled();
    expect(sse.clientCount()).toBe(1);
  });

  it("closes admin SSE connection when session has expired", async () => {
    const { req, res } = makeMockStream();
    sse.registerAdminOrderClient(10, res, req);

    mockFindSessionByPk.mockResolvedValue({
      id: 55,
      userId: 10,
      isValid: true,
      expiresAt: new Date(Date.now() - 1000),
      lastUsedAt: new Date(),
    });

    await sse.revalidateAdminClients();

    expect(res.end).toHaveBeenCalledTimes(1);
    expect(res.chunks.some((c) => c.includes("session_revoked") && c.includes("session_expired"))).toBe(true);
    expect(sse.clientCount()).toBe(0);
  });

  it("closes admin SSE connection when session is invalidated", async () => {
    const { req, res } = makeMockStream();
    sse.registerAdminOrderClient(10, res, req);

    mockFindSessionByPk.mockResolvedValue({
      id: 55,
      userId: 10,
      isValid: false,
      expiresAt: new Date(Date.now() + 60_000),
      lastUsedAt: new Date(),
    });

    await sse.revalidateAdminClients();

    expect(res.end).toHaveBeenCalledTimes(1);
    expect(res.chunks.some((c) => c.includes("session_invalidated"))).toBe(true);
    expect(sse.clientCount()).toBe(0);
  });

  it("closes admin SSE connection when user loses admin role", async () => {
    const { req, res } = makeMockStream();
    sse.registerAdminOrderClient(10, res, req);

    mockFindSessionByPk.mockResolvedValue({
      id: 55,
      userId: 10,
      isValid: true,
      expiresAt: new Date(Date.now() + 60_000),
      lastUsedAt: new Date(),
    });
    mockFindUserByPk.mockResolvedValue({
      id: 10,
      role: "user",
      disabledAt: null,
      deleted: false,
    });

    await sse.revalidateAdminClients();

    expect(res.end).toHaveBeenCalledTimes(1);
    expect(res.chunks.some((c) => c.includes("role_lost"))).toBe(true);
    expect(sse.clientCount()).toBe(0);
  });

  it("closes admin SSE connection when user account is disabled", async () => {
    const { req, res } = makeMockStream();
    sse.registerAdminOrderClient(10, res, req);

    mockFindSessionByPk.mockResolvedValue({
      id: 55,
      userId: 10,
      isValid: true,
      expiresAt: new Date(Date.now() + 60_000),
      lastUsedAt: new Date(),
    });
    mockFindUserByPk.mockResolvedValue({
      id: 10,
      role: "admin",
      disabledAt: new Date(),
      deleted: false,
    });

    await sse.revalidateAdminClients();

    expect(res.end).toHaveBeenCalledTimes(1);
    expect(res.chunks.some((c) => c.includes("account_suspended"))).toBe(true);
    expect(sse.clientCount()).toBe(0);
  });

  it("revalidateSession fails closed on DB error and idle timeout", async () => {
    mockFindSessionByPk.mockRejectedValueOnce(new Error("DB down"));
    const errRes = await revalidateSession({ sessionId: 55, userId: 10, roles: ["admin"] });
    expect(errRes).toEqual({ ok: false, reason: "revalidation_error" });

    mockFindSessionByPk.mockResolvedValueOnce({
      id: 55,
      userId: 10,
      isValid: true,
      expiresAt: new Date(Date.now() + 60_000),
      lastUsedAt: new Date(Date.now() - IDLE_TIMEOUT_MS - 60_000),
    });
    const idleRes = await revalidateSession({ sessionId: 55, userId: 10, roles: ["admin"] });
    expect(idleRes).toEqual({ ok: false, reason: "session_idle_expired" });
  });
});
