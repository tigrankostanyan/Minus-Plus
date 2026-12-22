"use strict";

const mockTx = {
  finished: undefined,
  commit: jest.fn(async () => {
    mockTx.finished = "commit";
  }),
  rollback: jest.fn(async () => {
    mockTx.finished = "rollback";
  }),
};

const mockOrderItemFindAll = jest.fn(async () => []);
const mockProductRepo = {
  findByIdentifier: jest.fn(),
  findById: jest.fn(),
  findMaxSortControl: jest.fn(async () => 1),
  create: jest.fn(),
  update: jest.fn(async (product, payload) => {
    Object.assign(product, payload);
    return product;
  }),
};

jest.mock("../src/utils/transaction", () => ({
  runInTransaction: jest.fn(async (work) => work(mockTx)),
}));
jest.mock("../src/utils/cache", () => ({
  get: jest.fn(async () => null),
  set: jest.fn(async () => {}),
  del: jest.fn(async () => {}),
}));
jest.mock("../src/repositories/productRepository", () => mockProductRepo);
jest.mock("../src/models", () => ({
  Sequelize: {
    Op: { or: Symbol("or"), gt: Symbol("gt"), like: Symbol("like"), in: Symbol("in") },
  },
  models: {
    Product: {},
    OrderItem: {
      findAll: (...args) => mockOrderItemFindAll(...args),
    },
    Category: { findAll: jest.fn(async () => []), findByPk: jest.fn(), findOne: jest.fn() },
    Subcategory: { findAll: jest.fn(async () => []), findByPk: jest.fn(), findOne: jest.fn() },
    Deal: { findAll: jest.fn(async () => []), findOne: jest.fn(async () => null) },
    File: { destroy: jest.fn(async () => 0) },
  },
}));

const productService = require("../src/services/product.service");
const pii = require("../src/lib/piiCrypto");
const mig20261224 = require("../src/migrations/20261224_add_order_item_stock_units");
const mig20261225 = require("../src/migrations/20261225_backfill_order_item_stock_units");
const mig20261226 = require("../src/migrations/20261226_order_search_tokens");

beforeEach(() => {
  jest.clearAllMocks();
});

describe("BUG-11: product.update snapshots legacy OrderItem.stockUnits before pack/unit changes", () => {
  test("computes and saves stockUnits for NULL legacy items using OLD unit & packOptions", async () => {
    const product = {
      id: 7,
      sku: "cheese-7",
      name: "Պանիր",
      unit: "500 գ",
      packOptions: ["500 գ", "1 կգ"],
      price: 2000,
      stock: 10,
      get() {
        return this;
      },
    };
    const legacyItem = {
      id: 501,
      quantity: 2,
      selectedPack: "1 կգ",
      stockUnits: null,
      update: jest.fn(async function (vals) {
        Object.assign(this, vals);
      }),
    };

    mockProductRepo.findByIdentifier.mockResolvedValueOnce(product);
    mockProductRepo.findById.mockResolvedValueOnce(product);
    mockOrderItemFindAll.mockResolvedValueOnce([legacyItem]);

    await productService.update(7, { unit: "1 կգ", packOptions: ["1 կգ"] });

    expect(mockOrderItemFindAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { productId: 7, stockUnits: null },
        transaction: mockTx,
      }),
    );
    // Computed using old unit 500 գ -> 2 × 1 կգ = 4 stockUnits (NOT 2)
    expect(legacyItem.update).toHaveBeenCalledWith(
      { stockUnits: 4 },
      { transaction: mockTx },
    );
    expect(mockProductRepo.update).toHaveBeenCalledWith(
      product,
      expect.objectContaining({ unit: "1 կգ", packOptions: ["1 կգ"] }),
      mockTx,
    );
  });
});

describe("BUG-11 migrations: 20261224 & 20261225", () => {
  test("20261224 adds stockUnits column if missing and backfills NULL rows idempotently", async () => {
    const cols = new Set(["id", "quantity", "selectedPack"]);
    const rows = [
      {
        id: 1,
        productId: 10,
        quantity: 2,
        selectedPack: "1 կգ",
        stockUnits: null,
        productExistsId: 10,
        productUnit: "500 գ",
        productPackOptions: JSON.stringify(["500 գ", "1 կգ"]),
      },
      {
        id: 2,
        productId: null,
        quantity: 3,
        selectedPack: "1 հատ",
        stockUnits: null,
        productExistsId: null,
        productUnit: null,
        productPackOptions: null,
      },
    ];
    const queries = [];
    const con = {
      async query(sql, opts = {}) {
        queries.push({ sql, opts });
        if (/SHOW COLUMNS FROM `order_items`/i.test(sql)) {
          return [Array.from(cols).map((Field) => ({ Field }))];
        }
        if (/ADD COLUMN `stockUnits`/i.test(sql)) {
          cols.add("stockUnits");
          return [{}];
        }
        if (/DROP COLUMN `stockUnits`/i.test(sql)) {
          cols.delete("stockUnits");
          return [{}];
        }
        if (/SELECT oi\.id/i.test(sql)) {
          const pending = rows.filter((r) => r.id > opts.replacements[0] && r.stockUnits === null);
          return [pending];
        }
        if (/UPDATE `order_items` SET `stockUnits` = \?/i.test(sql)) {
          const [units, id] = opts.replacements;
          const target = rows.find((r) => r.id === id);
          if (target && target.stockUnits === null) target.stockUnits = units;
          return [{}];
        }
        return [[]];
      },
    };

    await mig20261224.up(con);
    expect(cols.has("stockUnits")).toBe(true);
    expect(rows[0].stockUnits).toBe(4);
    expect(rows[1].stockUnits).toBe(3);

    // Re-running 20261224 / 20261225 is a clean idempotent no-op
    const updatedCount = await mig20261225.up(con);
    expect(updatedCount).toBe(0);

    // Down removes column cleanly
    await mig20261224.down(con);
    expect(cols.has("stockUnits")).toBe(false);
  });
});

describe("BUG-13: piiCrypto truncated HMAC search tokens & 20261226 migration", () => {
  const origKey = process.env.PII_ENCRYPTION_KEY;

  afterEach(() => {
    if (origKey === undefined) delete process.env.PII_ENCRYPTION_KEY;
    else process.env.PII_ENCRYPTION_KEY = origKey;
  });

  test("searchTokenHash returns null without key and 16-bit domain-separated ints with key", () => {
    delete process.env.PII_ENCRYPTION_KEY;
    expect(pii.searchTokenHash("t", "աբո")).toBeNull();
    expect(pii.extractOrderSearchTokens({ orderNumber: "PM-123456" })).toEqual([]);
    expect(pii.extractQuerySearchTokens("Աբովյան")).toEqual({
      textTokenHashes: [],
      phoneTokenHashes: [],
    });

    process.env.PII_ENCRYPTION_KEY = "c".repeat(64);
    const tHash = pii.searchTokenHash("t", "091");
    const pHash = pii.searchTokenHash("p", "091");
    expect(Number.isInteger(tHash)).toBe(true);
    expect(tHash).toBeGreaterThanOrEqual(0);
    expect(tHash).toBeLessThanOrEqual(65535);
    expect(Number.isInteger(pHash)).toBe(true);
    expect(pHash).toBeGreaterThanOrEqual(0);
    expect(pHash).toBeLessThanOrEqual(65535);
    // Domain separation across "t" and "p"
    expect(tHash).not.toBe(pHash);

    // Key change rotates token hashes completely
    process.env.PII_ENCRYPTION_KEY = "d".repeat(64);
    expect(pii.searchTokenHash("t", "091")).not.toBe(tHash);
  });

  test("order tokens cover encrypted Armenian address, +374/0 phone formats, and never contain plaintext", () => {
    process.env.PII_ENCRYPTION_KEY = "e".repeat(64);
    const plainAddress = "Աբովյան փողոց 15";
    const plainPhone = "+374 91 234567";
    const orderTokens = pii.extractOrderSearchTokens({
      orderNumber: "PM-123456",
      customerName: "Արամ Պետրոսյան",
      deliveryDistrict: "Ք․ Արթիկ",
      phone: pii.encryptPii(plainPhone),
      address: pii.encryptPii(plainAddress),
      locationResolvedAddress: pii.encryptPii("Abovyan 15, Artik"),
    });
    const orderTokenSet = new Set(orderTokens);

    // Zero plaintext values inside token array
    expect(orderTokens.every((t) => Number.isInteger(t) && t >= 0 && t <= 65535)).toBe(true);

    // Armenian address query tokens are subset of order tokens
    const addrQuery = pii.extractQuerySearchTokens("Աբովյան");
    expect(addrQuery.textTokenHashes.length).toBeGreaterThan(0);
    expect(addrQuery.textTokenHashes.every((h) => orderTokenSet.has(h))).toBe(true);

    // Local 0-prefixed partial phone query matches +374 encrypted phone
    const phoneQuery = pii.extractQuerySearchTokens("091234");
    expect(phoneQuery.phoneTokenHashes.length).toBeGreaterThan(0);
    expect(phoneQuery.phoneTokenHashes.every((h) => orderTokenSet.has(h))).toBe(true);

    // Very long query caps token count at maxTokensPerKind while staying a subset
    const longQuery = pii.extractQuerySearchTokens("Աբովյան փողոց 15", 6);
    expect(longQuery.textTokenHashes.length).toBeLessThanOrEqual(6);
    expect(longQuery.textTokenHashes.every((h) => orderTokenSet.has(h))).toBe(true);
  });

  test("20261226 migration creates table/indexes, backfills tokens in batches, is idempotent, and drops cleanly", async () => {
    process.env.PII_ENCRYPTION_KEY = "f".repeat(64);
    const tables = new Set(["orders"]);
    const cols = new Set(["id", "phoneBlindIndex"]);
    const indexes = new Set();
    const tokenPairs = new Set();
    const orders = [
      {
        id: 1,
        orderNumber: "PM-100001",
        customerName: "Անի",
        phone: pii.encryptPii("091234567"),
        address: pii.encryptPii("Աբովյան 1"),
        deliveryDistrict: "Ք․ Արթիկ",
        locationResolvedAddress: null,
        searchTokenVersion: 0,
      },
    ];
    const con = {
      async query(sql, opts = {}) {
        if (/information_schema\.TABLES/i.test(sql)) {
          return [tables.has(opts.replacements[0]) ? [{ 1: 1 }] : []];
        }
        if (/information_schema\.COLUMNS/i.test(sql)) {
          return [cols.has(opts.replacements[1]) ? [{ 1: 1 }] : []];
        }
        if (/information_schema\.STATISTICS/i.test(sql)) {
          return [indexes.has(opts.replacements[1]) ? [{ 1: 1 }] : []];
        }
        if (/ADD COLUMN `searchTokenVersion`/i.test(sql)) {
          cols.add("searchTokenVersion");
          return [{}];
        }
        if (/CREATE INDEX `([^`]+)`/i.test(sql)) {
          indexes.add(RegExp.$1);
          return [{}];
        }
        if (/CREATE TABLE IF NOT EXISTS `order_search_tokens`/i.test(sql)) {
          tables.add("order_search_tokens");
          return [{}];
        }
        if (/SELECT id, orderNumber/i.test(sql)) {
          const pending = orders.filter(
            (o) => o.id > opts.replacements[0] && o.searchTokenVersion === 0,
          );
          return [pending];
        }
        if (/INSERT IGNORE INTO `order_search_tokens`/i.test(sql)) {
          for (let i = 0; i < opts.replacements.length; i += 2) {
            tokenPairs.add(`${opts.replacements[i]}:${opts.replacements[i + 1]}`);
          }
          return [{}];
        }
        if (/UPDATE `orders` SET `searchTokenVersion` = 1/i.test(sql)) {
          for (const id of opts.replacements) {
            const target = orders.find((o) => o.id === id);
            if (target) target.searchTokenVersion = 1;
          }
          return [{}];
        }
        if (/DROP TABLE IF EXISTS `order_search_tokens`/i.test(sql)) {
          tables.delete("order_search_tokens");
          tokenPairs.clear();
          return [{}];
        }
        if (/DROP INDEX `([^`]+)`/i.test(sql)) {
          indexes.delete(RegExp.$1);
          return [{}];
        }
        if (/DROP COLUMN `searchTokenVersion`/i.test(sql)) {
          cols.delete("searchTokenVersion");
          return [{}];
        }
        return [[]];
      },
    };

    await mig20261226.up(con);
    expect(tables.has("order_search_tokens")).toBe(true);
    expect(cols.has("searchTokenVersion")).toBe(true);
    expect(indexes.has("idx_orders_deleted_created_id")).toBe(true);
    expect(indexes.has("idx_orders_deleted_search_ver_id")).toBe(true);
    expect(orders[0].searchTokenVersion).toBe(1);
    expect(tokenPairs.size).toBeGreaterThan(0);

    // Second up is idempotent
    expect(await mig20261226.backfillOrderSearchTokens(con)).toBe(0);

    // Down cleans up everything
    await mig20261226.down(con);
    expect(tables.has("order_search_tokens")).toBe(false);
    expect(cols.has("searchTokenVersion")).toBe(false);
    expect(indexes.size).toBe(0);
  });
});
