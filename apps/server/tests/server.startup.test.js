"use strict";

describe("server.js real startup DB sync regression", () => {
  const origEnv = { ...process.env };
  let processOnSpy;
  let logSpy;
  let errSpy;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...origEnv };
    processOnSpy = jest.spyOn(process, "on").mockImplementation(() => process);
    logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...origEnv };
    processOnSpy.mockRestore();
    logSpy.mockRestore();
    errSpy.mockRestore();
  });

  function bootServerWithMocks(mockDb) {
    const startRetention = jest.fn();
    const configureServerTimeout = jest.fn();
    const fakeHttpServer = { close: jest.fn((cb) => cb && cb()) };
    const fakeApp = {
      listen: jest.fn((_port, _host, cb) => {
        if (cb) cb();
        return fakeHttpServer;
      }),
    };

    jest.doMock("../src/models", () => mockDb);
    jest.doMock("../src/utils/retention", () => ({ startRetention }));
    jest.doMock("../src/security", () => ({ configureServerTimeout }));
    jest.doMock("../src/utils/redisClient", () => ({ quit: jest.fn(async () => {}) }));
    jest.doMock("../src/lib/sse", () => ({ closeAllClients: jest.fn() }));
    jest.doMock("../src/utils/logger", () => ({ logJson: jest.fn() }));

    const startServer = require("../src/utils/server");
    startServer(fakeApp);
    return { fakeApp, startRetention, configureServerTimeout };
  }

  async function flushPromises() {
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
  }

  test("development boot runs sync({ alter: true, force: false }) via syncDatabaseOnBoot", async () => {
    process.env.NODE_ENV = "development";
    delete process.env.DB_SYNC_ON_BOOT;
    delete process.env.DB_SYNC_ALTER;

    const mockDb = {
      ensureDatabaseExists: jest.fn(async () => {}),
      con: {
        sync: jest.fn(async () => {}),
        authenticate: jest.fn(async () => {}),
        close: jest.fn(async () => {}),
      },
    };

    const { startRetention } = bootServerWithMocks(mockDb);
    await flushPromises();

    expect(mockDb.ensureDatabaseExists).toHaveBeenCalledTimes(1);
    expect(mockDb.con.sync).toHaveBeenCalledWith({ alter: true, force: false });
    expect(mockDb.con.authenticate).not.toHaveBeenCalled();
    expect(startRetention).toHaveBeenCalledTimes(1);
  });

  test("development boot with DB_SYNC_ALTER=false runs non-destructive sync({ force: false })", async () => {
    process.env.NODE_ENV = "development";
    delete process.env.DB_SYNC_ON_BOOT;
    process.env.DB_SYNC_ALTER = "false";

    const mockDb = {
      ensureDatabaseExists: jest.fn(async () => {}),
      con: {
        sync: jest.fn(async () => {}),
        authenticate: jest.fn(async () => {}),
        close: jest.fn(async () => {}),
      },
    };

    const { startRetention } = bootServerWithMocks(mockDb);
    await flushPromises();

    expect(mockDb.ensureDatabaseExists).toHaveBeenCalledTimes(1);
    expect(mockDb.con.sync).toHaveBeenCalledWith({ force: false });
    expect(startRetention).toHaveBeenCalledTimes(1);
  });

  test("production boot ignores DB_SYNC_ALTER=true and runs non-destructive sync({ force: false })", async () => {
    process.env.NODE_ENV = "production";
    process.env.PII_ENCRYPTION_KEY = "a".repeat(64);
    process.env.INTERNAL_SSR_SECRET = "s".repeat(32);
    delete process.env.DB_SYNC_ON_BOOT;
    process.env.DB_SYNC_ALTER = "true";

    const mockDb = {
      ensureDatabaseExists: jest.fn(async () => {}),
      con: {
        sync: jest.fn(async () => {}),
        authenticate: jest.fn(async () => {}),
        close: jest.fn(async () => {}),
      },
    };

    const { startRetention } = bootServerWithMocks(mockDb);
    await flushPromises();

    expect(mockDb.ensureDatabaseExists).toHaveBeenCalledTimes(1);
    expect(mockDb.con.sync).toHaveBeenCalledWith({ force: false });
    expect(startRetention).toHaveBeenCalledTimes(1);
  });

  test("DB_SYNC_ON_BOOT=false calls authenticate() only without syncing", async () => {
    process.env.NODE_ENV = "development";
    process.env.DB_SYNC_ON_BOOT = "false";

    const mockDb = {
      ensureDatabaseExists: jest.fn(async () => {}),
      con: {
        sync: jest.fn(async () => {}),
        authenticate: jest.fn(async () => {}),
        close: jest.fn(async () => {}),
      },
    };

    const { startRetention } = bootServerWithMocks(mockDb);
    await flushPromises();

    expect(mockDb.ensureDatabaseExists).not.toHaveBeenCalled();
    expect(mockDb.con.sync).not.toHaveBeenCalled();
    expect(mockDb.con.authenticate).toHaveBeenCalledTimes(1);
    expect(startRetention).toHaveBeenCalledTimes(1);
  });
});
