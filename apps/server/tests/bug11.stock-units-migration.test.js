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
const mig20261224 = require("../src/migrations/20261224_add_order_item_stock_units");
const mig20261225 = require("../src/migrations/20261225_backfill_order_item_stock_units");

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
    // Computed using old unit 500 g -> 2 x 1 kg = 4 stockUnits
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

    const updatedCount = await mig20261225.up(con);
    expect(updatedCount).toBe(0);

    await mig20261224.down(con);
    expect(cols.has("stockUnits")).toBe(false);
  });
});
