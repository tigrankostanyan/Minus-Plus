"use strict";

// BUG-11 regression: pack change -> cancel blocked while needs_review -> cancel OK after resolve.

const mockTx = { LOCK: { UPDATE: "UPDATE" }, commit: jest.fn(async () => {}), rollback: jest.fn(async () => {}) };

const mkItem = (o) => ({
  quantity: 2,
  selectedPack: "1 կգ",
  stockUnits: null,
  stockUnitsStatus: null,
  ...o,
  update: jest.fn(async function (vals) {
    Object.assign(this, vals);
    return this;
  }),
  toJSON() {
    return this;
  },
});

const store = { items: [], product: null, order: null };

jest.mock("../src/utils/transaction", () => ({
  runInTransaction: async (work) => work(mockTx),
}));
jest.mock("../src/utils/cache", () => ({
  get: jest.fn(async () => null),
  set: jest.fn(async () => {}),
  del: jest.fn(async () => {}),
}));
jest.mock("../src/lib/sse", () => ({ broadcastAdminOrderEvent: jest.fn() }));
jest.mock("../src/repositories/orderRepository", () => ({
  findById: jest.fn(async () => store.order),
  findAndCountAll: jest.fn(),
}));
jest.mock("../src/repositories/productRepository", () => ({
  findByIdentifier: jest.fn(async () => store.product),
  findById: jest.fn(async () => store.product),
  update: jest.fn(async (product, payload) => Object.assign(product, payload)),
}));
jest.mock("../src/models", () => ({
  Sequelize: { Op: { or: Symbol("or"), and: Symbol("and"), gt: Symbol("gt"), lt: Symbol("lt"), like: Symbol("like"), in: Symbol("in") } },
  con: { query: jest.fn() },
  models: {
    Order: { findByPk: jest.fn(async () => store.order), findAll: jest.fn(async () => []) },
    OrderItem: {
      findAll: jest.fn(async ({ where }) =>
        store.items.filter((i) =>
          where.orderId !== undefined
            ? i.orderId === where.orderId
            : i.productId === where.productId && i.stockUnits === where.stockUnits,
        ),
      ),
      findByPk: jest.fn(async (id) => store.items.find((i) => i.id === Number(id)) || null),
    },
    Product: { findAll: jest.fn(async () => [store.product]) },
    Deal: { findAll: jest.fn(async () => []), findOne: jest.fn(async () => null) },
    Contact: { findOne: jest.fn(async () => null) },
    Category: { findAll: jest.fn(async () => []), findByPk: jest.fn(), findOne: jest.fn() },
    Subcategory: { findAll: jest.fn(async () => []), findByPk: jest.fn(), findOne: jest.fn() },
    File: { destroy: jest.fn(async () => 0) },
  },
}));

const productService = require("../src/services/product.service");
const orderService = require("../src/services/order.service");

function setup(reviewItemOverrides = {}) {
  store.product = {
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
    update: jest.fn(async function (vals) {
      Object.assign(this, vals);
      return this;
    }),
  };
  store.order = {
    id: 10,
    status: "CONFIRMED",
    deliveryTimeframe: null,
    statusHistory: [],
    update: jest.fn(async function (vals) {
      Object.assign(this, vals);
      return this;
    }),
  };
  store.items = [
    mkItem({ id: 1, orderId: 10, productId: 7, stockUnitsStatus: "needs_review", stockUnitsEstimate: 2, ...reviewItemOverrides }),
    mkItem({ id: 2, orderId: 11, productId: 7 }), // ordinary legacy item, no review flag
  ];
}

describe("BUG-11 review flow", () => {
  test("pack change skips needs_review items, cancel is blocked until resolved, then succeeds", async () => {
    setup();

    // 1. packaging change (500 g base -> 1 kg base)
    await productService.update(7, { unit: "1 կգ", packOptions: ["1 կգ"] });
    expect(store.items[1].stockUnits).toBe(4); // ordinary legacy item snapshotted with OLD pack
    expect(store.items[0].update).not.toHaveBeenCalled(); // review item untouched
    expect(store.items[0].stockUnits).toBeNull();

    // 2. cancellation attempt before manual confirmation -> 409, stock untouched
    await expect(orderService.updateStatus(10, { status: "CANCELLED" }, 1)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(store.product.stock).toBe(10);
    expect(store.order.status).toBe("CONFIRMED");

    // 3. manual confirmation of the true quantity (4 base units of the old 500 g pack)
    await orderService.resolveStockReviewItem(1, 4);
    expect(store.items[0]).toMatchObject({ stockUnits: 4, stockUnitsStatus: "resolved" });

    // 4. cancellation now succeeds and restores exactly the confirmed units
    await orderService.updateStatus(10, { status: "CANCELLED" }, 1);
    expect(store.order.status).toBe("CANCELLED");
    expect(store.product.stock).toBe(14);
  });

  test("needs_review blocks restore even when stockUnits already holds a value", async () => {
    setup({ stockUnits: 2 });
    await expect(orderService.updateStatus(10, { status: "CANCELLED" }, 1)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(store.product.stock).toBe(10);
  });
});
