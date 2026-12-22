"use strict";
// Tests for transaction helpers (rollbackQuietly, runInTransaction).
// db is mocked so no real database is needed.

jest.mock("../src/utils/db", () => ({
  con: {
    transaction: jest.fn(),
  },
}));

const dbCon = require("../src/utils/db");
const { rollbackQuietly, runInTransaction } = require("../src/utils/transaction");
const AppError = require("../src/utils/appError");

function makeTxn() {
  const t = {
    finished: undefined,
    commit: jest.fn(async () => {
      t.finished = "commit";
    }),
    rollback: jest.fn(async () => {
      t.finished = "rollback";
    }),
  };
  return t;
}

describe("rollbackQuietly", () => {
  it("calls rollback and resolves even on error", async () => {
    const t = makeTxn();
    t.rollback.mockRejectedValue(new Error("rb fail"));
    await expect(rollbackQuietly(t)).resolves.toBeUndefined();
    expect(t.rollback).toHaveBeenCalled();
  });
});

describe("runInTransaction", () => {
  it("passes the transaction to work, keeps committed transactions committed, and returns value", async () => {
    const t = makeTxn();
    dbCon.con.transaction.mockResolvedValue(t);
    let receivedTx;
    const result = await runInTransaction(async (tx) => {
      receivedTx = tx;
      await tx.commit();
      return 42;
    });
    expect(result).toBe(42);
    expect(receivedTx).toBe(t);
    expect(t.commit).toHaveBeenCalledTimes(1);
    expect(t.rollback).not.toHaveBeenCalled();
  });

  it("SEC-03: rolls back automatically when work returns early without commit or rollback", async () => {
    const t = makeTxn();
    dbCon.con.transaction.mockResolvedValue(t);
    const result = await runInTransaction(async () => ({ verified: false }));
    expect(result).toEqual({ verified: false });
    expect(t.commit).not.toHaveBeenCalled();
    expect(t.rollback).toHaveBeenCalledTimes(1);
  });

  it("SEC-03: does not double-rollback when work already rolled back before returning", async () => {
    const t = makeTxn();
    dbCon.con.transaction.mockResolvedValue(t);
    const result = await runInTransaction(async (tx) => {
      await tx.rollback();
      return { verified: false };
    });
    expect(result).toEqual({ verified: false });
    expect(t.rollback).toHaveBeenCalledTimes(1);
  });

  it("rolls back and re-throws AppError", async () => {
    const t = makeTxn();
    dbCon.con.transaction.mockResolvedValue(t);
    const err = new AppError("bad input", 400);
    await expect(runInTransaction(async () => { throw err; })).rejects.toBe(err);
    expect(t.rollback).toHaveBeenCalledTimes(1);
  });

  it("rolls back and wraps unknown errors as 500", async () => {
    const t = makeTxn();
    dbCon.con.transaction.mockResolvedValue(t);
    await expect(
      runInTransaction(async () => { throw new Error("db crash"); })
    ).rejects.toMatchObject({ statusCode: 500 });
    expect(t.rollback).toHaveBeenCalledTimes(1);
  });
});
