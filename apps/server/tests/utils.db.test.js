"use strict";

jest.mock("mysql2/promise", () => ({
  createConnection: jest.fn(),
}));

const mysql = require("mysql2/promise");
const { ensureDatabaseExists } = require("../src/utils/db");

describe("db – ensureDatabaseExists", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("creates database with utf8mb4 and closes connection", async () => {
    const query = jest.fn().mockResolvedValue([{}]);
    const end = jest.fn().mockResolvedValue();
    mysql.createConnection.mockResolvedValue({ query, end });

    await ensureDatabaseExists({
      database: "plus_minus",
      host: "127.0.0.1",
      port: 3306,
      user: "root",
      password: "secret",
    });

    expect(mysql.createConnection).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "127.0.0.1",
        port: 3306,
        user: "root",
        password: "secret",
      }),
    );
    expect(query).toHaveBeenCalledWith(
      "CREATE DATABASE IF NOT EXISTS `plus_minus` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    expect(end).toHaveBeenCalledTimes(1);
  });

  test("rejects empty or invalid database identifiers before connecting", async () => {
    await expect(ensureDatabaseExists({ database: "" })).rejects.toThrow(
      "DB_NAME is not configured",
    );
    await expect(
      ensureDatabaseExists({ database: "plus_minus; DROP TABLE users" }),
    ).rejects.toThrow("Invalid DB_NAME identifier");
    expect(mysql.createConnection).not.toHaveBeenCalled();
  });

  test("ignores ER_DBACCESS_DENIED_ERROR (1044) so pre-provisioned DBs still boot", async () => {
    const err = Object.assign(new Error("Access denied"), {
      code: "ER_DBACCESS_DENIED_ERROR",
      errno: 1044,
    });
    const query = jest.fn().mockRejectedValue(err);
    const end = jest.fn().mockResolvedValue();
    mysql.createConnection.mockResolvedValue({ query, end });

    await expect(
      ensureDatabaseExists({ database: "plus_minus" }),
    ).resolves.toBeUndefined();
    expect(end).toHaveBeenCalledTimes(1);
  });

  test("rethrows unexpected query errors and closes connection", async () => {
    const err = Object.assign(new Error("Server gone away"), {
      code: "PROTOCOL_CONNECTION_LOST",
    });
    const query = jest.fn().mockRejectedValue(err);
    const end = jest.fn().mockResolvedValue();
    mysql.createConnection.mockResolvedValue({ query, end });

    await expect(
      ensureDatabaseExists({ database: "plus_minus" }),
    ).rejects.toThrow("Server gone away");
    expect(end).toHaveBeenCalledTimes(1);
  });
});
