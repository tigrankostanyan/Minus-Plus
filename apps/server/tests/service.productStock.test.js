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

jest.mock("../src/utils/transaction", () => ({
  runInTransaction: jest.fn(async (work) => work(mockTx)),
}));

jest.mock("../src/utils/cache", () => ({
  get: jest.fn(async () => null),
  set: jest.fn(async () => {}),
  del: jest.fn(async () => {}),
}));

const mockRepo = {
  findByIdentifier: jest.fn(),
  findById: jest.fn(),
  findMaxSortControl: jest.fn(async () => 1),
  create: jest.fn(),
  update: jest.fn(),
};

jest.mock("../src/repositories/productRepository", () => mockRepo);

jest.mock("../src/models", () => ({
  Sequelize: {
    Op: { or: Symbol("or"), gt: Symbol("gt"), like: Symbol("like"), in: Symbol("in") },
  },
  models: {
    Product: {},
    Category: { findAll: jest.fn(async () => []), findByPk: jest.fn(), findOne: jest.fn() },
    Subcategory: { findAll: jest.fn(async () => []), findByPk: jest.fn(), findOne: jest.fn() },
    Deal: { findAll: jest.fn(async () => []), findOne: jest.fn(async () => null) },
    File: { destroy: jest.fn(async () => 0) },
  },
}));

const productService = require("../src/services/product.service");

beforeEach(() => {
  jest.clearAllMocks();
});

describe("BUG-08: strict integer validation for product stock", () => {
  const invalidStocks = [3.5, "3.5", "3.0", -1, "-5", "abc", "", null, true, false, NaN, Infinity];

  test("create() rejects fractional and non-integer stock values with HTTP 400", async () => {
    for (const badStock of invalidStocks) {
      await expect(
        productService.create({
          name: "Թեստ ապրանք",
          price: 1000,
          stock: badStock,
          categoryId: 1,
        }),
      ).rejects.toMatchObject({ statusCode: 400 });
    }
  });

  test("update() rejects fractional and non-integer stock values with HTTP 400", async () => {
    mockRepo.findByIdentifier.mockResolvedValue({
      id: 1,
      unit: "1 հատ",
      packOptions: ["1 հատ"],
      price: 1000,
      stock: 5,
    });

    for (const badStock of invalidStocks) {
      await expect(
        productService.update(1, { stock: badStock }),
      ).rejects.toMatchObject({ statusCode: 400 });
    }
  });

  test("updateStock() rejects fractional and non-integer stock values with HTTP 400 and accepts valid integers", async () => {
    const product = {
      id: 1,
      sku: "pm-1",
      name: "Թեստ",
      unit: "1 հատ",
      packOptions: ["1 հատ"],
      price: 1000,
      stock: 5,
      update: jest.fn(async function (vals) {
        Object.assign(this, vals);
        return this;
      }),
      get: function () {
        return this;
      },
    };
    mockRepo.findByIdentifier.mockResolvedValue(product);
    mockRepo.findById.mockResolvedValue(product);

    for (const badStock of invalidStocks) {
      await expect(productService.updateStock(1, badStock)).rejects.toMatchObject({
        statusCode: 400,
      });
    }

    await productService.updateStock(1, "12");
    expect(product.update).toHaveBeenCalledWith({ stock: 12 });

    await productService.updateStock(1, 0);
    expect(product.update).toHaveBeenCalledWith({ stock: 0 });
  });

  test("updateStock() rejects products that have variants with HTTP 400", async () => {
    const product = {
      id: 2,
      sku: "pm-2",
      name: "Տարբերակներով",
      unit: "հատ",
      packOptions: [],
      price: 950,
      stock: 10,
      variants: [{ id: "v-1", label: "Lemon", color: "#B29916", stock: 10 }],
      update: jest.fn(),
    };
    mockRepo.findByIdentifier.mockResolvedValue(product);

    await expect(productService.updateStock(2, 20)).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(product.update).not.toHaveBeenCalled();
  });
});
