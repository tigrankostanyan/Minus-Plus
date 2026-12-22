"use strict";

const mockTxList = [];

jest.mock("../src/utils/db", () => ({
  con: {
    transaction: jest.fn(async () => {
      const t = {
        LOCK: { UPDATE: "UPDATE" },
        finished: undefined,
        commit: jest.fn(async () => {
          t.finished = "commit";
        }),
        rollback: jest.fn(async () => {
          t.finished = "rollback";
        }),
      };
      mockTxList.push(t);
      return t;
    }),
  },
}));

const mockUserFindByPk = jest.fn();
jest.mock("../src/models", () => ({
  models: {
    User: {
      findByPk: (...args) => mockUserFindByPk(...args),
    },
  },
}));

const mockRedisSet = jest.fn(async () => "OK");
jest.mock("../src/utils/redisClient", () => ({
  set: (...args) => mockRedisSet(...args),
  get: jest.fn(async () => null),
  del: jest.fn(async () => {}),
  incr: jest.fn(async () => 1),
  expire: jest.fn(async () => {}),
}));

const mockVerifyMfaChallengeToken = jest.fn();
jest.mock("../src/utils/sessionManager", () => ({
  verifyMfaChallengeToken: (...args) => mockVerifyMfaChallengeToken(...args),
}));

const mockVerifyRecoveryCode = jest.fn();
jest.mock("../src/utils/totp", () => ({
  verifyRecoveryCode: (...args) => mockVerifyRecoveryCode(...args),
  verifyAndConsumeTotp: jest.fn(),
  generateSecret: jest.fn(),
  generateRecoveryCodes: jest.fn(),
}));

jest.mock("../src/lib/session", () => ({
  createSessionAndSetCookies: jest.fn(async () => ({})),
  revokeAllUserSessions: jest.fn(async () => {}),
}));

jest.mock("../src/utils/securityLogger", () => ({
  logSecurityEvent: jest.fn(),
  EVENT: {
    MFA_RECOVERY_CODE_USED: "mfa.recovery_used",
    MFA_CHALLENGE_FAILURE: "mfa.challenge_failure",
    MFA_CHALLENGE_SUCCESS: "mfa.challenge_success",
    LOGIN_SUCCESS: "auth.login_success",
  },
}));

const mfaController = require("../src/controllers/mfa");

function makeReqRes(body) {
  const req = {
    body,
    ip: "127.0.0.1",
    headers: { "user-agent": "jest-test" },
  };
  const res = {
    status: jest.fn(() => res),
    json: jest.fn(() => res),
  };
  const next = jest.fn();
  return { req, res, next };
}

async function runChallenge(req, res, next) {
  mfaController.challenge(req, res, next);
  await new Promise((resolve) => setImmediate(resolve));
}

beforeEach(() => {
  mockTxList.length = 0;
  jest.clearAllMocks();
});

describe("SEC-03: MFA recovery code transaction closure", () => {
  it("rolls back transaction when locked user is disabled/invalid", async () => {
    mockVerifyMfaChallengeToken.mockResolvedValue({
      valid: true,
      jti: "jti-1",
      user: { id: 7, role: "admin" },
    });
    mockUserFindByPk.mockResolvedValue({
      id: 7,
      disabledAt: new Date(),
      deleted: false,
      mfaEnabledAt: new Date(),
    });

    const { req, res, next } = makeReqRes({
      mfaToken: "tok",
      recoveryCode: "ABCD-EFGH",
    });

    await runChallenge(req, res, next);

    expect(mockTxList).toHaveLength(1);
    expect(mockTxList[0].rollback).toHaveBeenCalledTimes(1);
    expect(mockTxList[0].commit).not.toHaveBeenCalled();
    expect(mockTxList[0].finished).toBe("rollback");
  });

  it("rolls back transaction when recovery code does not match", async () => {
    mockVerifyMfaChallengeToken.mockResolvedValue({
      valid: true,
      jti: "jti-2",
      user: { id: 7, role: "admin" },
    });
    mockUserFindByPk.mockResolvedValue({
      id: 7,
      disabledAt: null,
      deleted: false,
      mfaEnabledAt: new Date(),
      mfaRecoveryCodeHashes: JSON.stringify(["hash1"]),
    });
    mockVerifyRecoveryCode.mockReturnValue({ valid: false, index: -1 });

    const { req, res, next } = makeReqRes({
      mfaToken: "tok",
      recoveryCode: "WRONG-CODE",
    });

    await runChallenge(req, res, next);

    expect(mockTxList).toHaveLength(1);
    expect(mockTxList[0].rollback).toHaveBeenCalledTimes(1);
    expect(mockTxList[0].commit).not.toHaveBeenCalled();
    expect(mockTxList[0].finished).toBe("rollback");
  });

  it("rolls back transaction when challenge jti was already consumed", async () => {
    mockVerifyMfaChallengeToken.mockResolvedValue({
      valid: true,
      jti: "jti-replay",
      user: { id: 7, role: "admin" },
    });
    mockUserFindByPk.mockResolvedValue({
      id: 7,
      disabledAt: null,
      deleted: false,
      mfaEnabledAt: new Date(),
      mfaRecoveryCodeHashes: JSON.stringify(["hash1"]),
    });
    mockVerifyRecoveryCode.mockReturnValue({ valid: true, index: 0 });
    mockRedisSet.mockResolvedValueOnce(null);

    const { req, res, next } = makeReqRes({
      mfaToken: "tok",
      recoveryCode: "ABCD-EFGH",
    });

    await runChallenge(req, res, next);

    expect(mockTxList).toHaveLength(1);
    expect(mockTxList[0].rollback).toHaveBeenCalledTimes(1);
    expect(mockTxList[0].commit).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  it("commits transaction on valid recovery code", async () => {
    const save = jest.fn(async () => {});
    mockVerifyMfaChallengeToken.mockResolvedValue({
      valid: true,
      jti: "jti-ok",
      user: { id: 7, role: "admin", toJSON: () => ({ id: 7, role: "admin" }) },
    });
    mockUserFindByPk.mockResolvedValue({
      id: 7,
      disabledAt: null,
      deleted: false,
      mfaEnabledAt: new Date(),
      mfaRecoveryCodeHashes: JSON.stringify(["hash1", "hash2"]),
      save,
    });
    mockVerifyRecoveryCode.mockReturnValue({ valid: true, index: 0 });
    mockRedisSet.mockResolvedValueOnce("OK");

    const { req, res, next } = makeReqRes({
      mfaToken: "tok",
      recoveryCode: "ABCD-EFGH",
    });

    await runChallenge(req, res, next);

    expect(mockTxList).toHaveLength(1);
    expect(mockTxList[0].commit).toHaveBeenCalledTimes(1);
    expect(mockTxList[0].rollback).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledTimes(1);
  });
});
