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
  const t = { commit: jest.fn(), rollback: jest.fn() };
  t.commit.mockResolvedValue(undefined);
  t.rollback.mockResolvedValue(undefined);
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
  it("passes the transaction to work and returns its value", async () => {
    const t = makeTxn();
    dbCon.con.transaction.mockResolvedValue(t);
    let receivedTx;
    const result = await runInTransaction(async (tx) => {
      receivedTx = tx;
      return 42;
    });
    expect(result).toBe(42);
    // runInTransaction does not commit — the caller is responsible.
    expect(receivedTx).toBe(t);
  });

  it("rolls back and re-throws AppError", async () => {
    const t = makeTxn();
    dbCon.con.transaction.mockResolvedValue(t);
    const err = new AppError("bad input", 400);
    await expect(runInTransaction(async () => { throw err; })).rejects.toBe(err);
    expect(t.rollback).toHaveBeenCalled();
  });

  it("rolls back and wraps unknown errors as 500", async () => {
    const t = makeTxn();
    dbCon.con.transaction.mockResolvedValue(t);
    await expect(
      runInTransaction(async () => { throw new Error("db crash"); })
    ).rejects.toMatchObject({ statusCode: 500 });
    expect(t.rollback).toHaveBeenCalled();
  });
});
