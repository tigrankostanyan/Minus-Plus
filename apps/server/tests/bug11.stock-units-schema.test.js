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
const { DataTypes } = require("sequelize");
const defineOrderItem = require("../src/models/orderItem");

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

describe("BUG-11 Model-First schema: OrderItem stockUnits & reconciliation columns/index", () => {
  test("OrderItem model defines stockUnits, reconciliation columns, and idx_order_items_stock_status", () => {
    const defined = {};
    const fakeCon = {
      define(tableName, attrs, opts) {
        defined.tableName = tableName;
        defined.attrs = attrs;
        defined.opts = opts;
        return defined;
      },
    };

    defineOrderItem(fakeCon, DataTypes);

    expect(defined.tableName).toBe("order_items");
    expect(defined.attrs.stockUnits).toMatchObject({ type: DataTypes.INTEGER, allowNull: true });
    expect(defined.attrs.stockUnitsStatus).toMatchObject({ allowNull: true });
    expect(defined.attrs.stockUnitsEstimate).toMatchObject({ type: DataTypes.INTEGER, allowNull: true });
    expect(defined.attrs.stockUnitsReviewReason).toMatchObject({ allowNull: true });
    expect(defined.opts.indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "idx_order_items_stock_status",
          fields: ["stockUnitsStatus"],
        }),
      ]),
    );
  });
});
