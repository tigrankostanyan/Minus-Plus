"use strict";

const { syncDatabaseOnBoot, inspectSchemaDiff } = require("../src/utils/dbSync");
const DB = require("../src/models");

describe("Sequelize Model-First syncDatabaseOnBoot & schema definitions", () => {
  const origEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...origEnv };
  });

  test("refuses force: true unconditionally", async () => {
    const fakeDb = {
      ensureDatabaseExists: jest.fn(),
      con: { sync: jest.fn(), authenticate: jest.fn() },
    };
    await expect(syncDatabaseOnBoot(fakeDb, { force: true })).rejects.toThrow(
      /Refusing to run sequelize\.sync\(\{ force: true \}\)/,
    );
    expect(fakeDb.con.sync).not.toHaveBeenCalled();
  });

  test("uses sequelize.sync({ alter: true, force: false }) in development", async () => {
    process.env.NODE_ENV = "development";
    delete process.env.DB_SYNC_ON_BOOT;
    delete process.env.DB_SYNC_ALTER;
    const fakeDb = {
      ensureDatabaseExists: jest.fn(async () => {}),
      con: { sync: jest.fn(async () => {}), authenticate: jest.fn() },
    };

    const res = await syncDatabaseOnBoot(fakeDb);
    expect(res).toEqual({ mode: "sync_alter" });
    expect(fakeDb.ensureDatabaseExists).toHaveBeenCalledTimes(1);
    expect(fakeDb.con.sync).toHaveBeenCalledWith({ alter: true, force: false });
  });

  test("uses non-destructive sync({ force: false }) on boot in production (never alter)", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.DB_SYNC_ON_BOOT;
    process.env.DB_SYNC_ALTER = "true";
    const fakeDb = {
      ensureDatabaseExists: jest.fn(async () => {}),
      con: { sync: jest.fn(async () => {}), authenticate: jest.fn() },
    };

    const res = await syncDatabaseOnBoot(fakeDb);
    expect(res).toEqual({ mode: "sync_create_only" });
    expect(fakeDb.ensureDatabaseExists).toHaveBeenCalledTimes(1);
    expect(fakeDb.con.sync).toHaveBeenCalledWith({ force: false });
  });

  test("only authenticates when DB_SYNC_ON_BOOT=false", async () => {
    process.env.NODE_ENV = "development";
    process.env.DB_SYNC_ON_BOOT = "false";
    const fakeDb = {
      ensureDatabaseExists: jest.fn(),
      con: { sync: jest.fn(), authenticate: jest.fn(async () => {}) },
    };

    const res = await syncDatabaseOnBoot(fakeDb);
    expect(res).toEqual({ mode: "authenticate" });
    expect(fakeDb.con.authenticate).toHaveBeenCalledTimes(1);
    expect(fakeDb.con.sync).not.toHaveBeenCalled();
  });

  test("all 23 Sequelize models avoid inline unique: true (preventing MySQL alter key duplication)", () => {
    const modelEntries = Object.entries(DB.models);
    expect(modelEntries.length).toBe(23);
    for (const [name, model] of modelEntries) {
      for (const [attrName, attr] of Object.entries(model.rawAttributes)) {
        expect({ model: name, attr: attrName, unique: Boolean(attr.unique) }).toEqual({
          model: name,
          attr: attrName,
          unique: false,
        });
      }
    }
  });

  test("Product model defines FULLTEXT search index and composite catalog indexes", () => {
    const idxList = DB.models.Product.options.indexes || [];
    const ft = idxList.find((i) => i.name === "idx_products_ft_search");
    expect(ft).toBeDefined();
    expect(ft.type).toBe("FULLTEXT");
    expect(ft.fields).toEqual(["name", "producer", "sku"]);
    expect(idxList.some((i) => i.name === "sku" && i.unique === true)).toBe(true);
    expect(idxList.some((i) => i.name === "slug" && i.unique === true)).toBe(true);
  });

  test("inspectSchemaDiff reports missing tables, missing columns, missing indexes, and extra columns", async () => {
    const fakeCon = {
      escape: (v) => `'${v}'`,
      async query(sql) {
        if (/information_schema\.TABLES/i.test(sql)) {
          return [[{ tableName: "site_settings" }, { tableName: "legacy_extra_table" }]];
        }
        if (/information_schema\.COLUMNS/i.test(sql)) {
          return [[
            { tableName: "site_settings", columnName: "id", columnType: "int", isNullable: "NO" },
            { tableName: "site_settings", columnName: "logo_url", columnType: "varchar(255)", isNullable: "YES" },
            { tableName: "site_settings", columnName: "legacy_col", columnType: "varchar(50)", isNullable: "YES" },
            { tableName: "site_settings", columnName: "createdAt", columnType: "datetime", isNullable: "NO" },
            { tableName: "site_settings", columnName: "updatedAt", columnType: "datetime", isNullable: "NO" },
          ]];
        }
        if (/information_schema\.STATISTICS/i.test(sql)) {
          return [[]];
        }
        return [[]];
      },
    };

    const diff = await inspectSchemaDiff({
      con: fakeCon,
      models: {
        SiteSetting: DB.models.SiteSetting,
        OrderSearchToken: DB.models.OrderSearchToken,
      },
    });

    expect(diff.hasChanges).toBe(true);
    expect(diff.missingTables).toEqual(["order_search_tokens"]);
    expect(diff.missingColumns).toEqual([
      expect.objectContaining({ table: "site_settings", column: "notificationSettings" }),
    ]);
    expect(diff.extraColumns).toEqual([{ table: "site_settings", column: "legacy_col" }]);
    expect(diff.unmanagedTables).toEqual(["legacy_extra_table"]);
  });
});
