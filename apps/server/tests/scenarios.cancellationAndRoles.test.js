"use strict";

/**
 * Integration scenarios (part 2): cancellation stock restoration and role separation.
 */

process.env.NODE_ENV = "test";

jest.mock("../src/models", () => require("./helpers/fakeShop").modelsMock);
jest.mock("../src/utils/transaction", () => require("./helpers/fakeShop").transactionMock);
jest.mock("../src/repositories/orderRepository", () => require("./helpers/fakeShop").repoMock);
jest.mock("../src/lib/sse", () => ({ broadcastAdminOrderEvent: jest.fn() }));
jest.mock("../src/utils/redisClient", () => ({
  async get() { return null; },
  async set() { return "OK"; },
  async del() {},
}));

const { resetShop, addProduct, state } = require("./helpers/fakeShop");
const orderService = require("../src/services/order.service");
const { requireRole } = require("../src/middleware/authorization");

const baseBody = {
  customerName: "Արամ Պետրոսյան",
  phone: "091234567",
  address: "Արթիկ, Աբովյան 1",
  deliveryDistrict: "Ք․ Արթիկ",
  payment: "cash",
};

const order = (items, extra = {}) => orderService.createOrder({ ...baseBody, items, ...extra });
const stockOf = (id) => state.products.get(id).stock;

beforeEach(() => {
  resetShop();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("cancellation restores stock exactly once", () => {
  test("plain product", async () => {
    addProduct({ id: 1, stock: 5 });
    const res = await order([{ productId: "pm-1", quantity: 3 }]);
    expect(stockOf(1)).toBe(2);
    await orderService.updateStatus(res.id, { status: "CANCELLED" }, 1);
    expect(stockOf(1)).toBe(5);
  });

  test("repeated cancel / later delete do not restore a second time", async () => {
    addProduct({ id: 1, stock: 5 });
    const res = await order([{ productId: "pm-1", quantity: 3 }]);
    await orderService.updateStatus(res.id, { status: "CANCELLED" }, 1);
    await orderService.updateStatus(res.id, { status: "CANCELLED" }, 1);
    await orderService.removeOrder(res.id);
    expect(stockOf(1)).toBe(5);
  });

  test("cancelled order cannot be re-opened", async () => {
    addProduct({ id: 1, stock: 5 });
    const res = await order([{ productId: "pm-1", quantity: 1 }]);
    await orderService.updateStatus(res.id, { status: "CANCELLED" }, 1);
    await expect(orderService.updateStatus(res.id, { status: "CONFIRMED" }, 1)).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  test("variant stock returns to the variant that was bought", async () => {
    addProduct({
      id: 1,
      stock: 5,
      variants: [
        { id: "red", label: "Կարմիր", stock: 2 },
        { id: "blue", label: "Կապույտ", stock: 3 },
      ],
    });
    const res = await order([{ productId: "pm-1", variantId: "blue", quantity: 2 }]);
    await orderService.updateStatus(res.id, { status: "CANCELLED" }, 1);
    const variants = state.products.get(1).variants;
    expect(variants.find((v) => v.id === "red").stock).toBe(2);
    expect(variants.find((v) => v.id === "blue").stock).toBe(3);
    expect(stockOf(1)).toBe(5);
  });

  test("double confirmation (CONFIRMED twice) is harmless", async () => {
    addProduct({ id: 1, stock: 5 });
    const res = await order([{ productId: "pm-1", quantity: 1 }]);
    await orderService.updateStatus(res.id, { status: "CONFIRMED" }, 1);
    const again = await orderService.updateStatus(res.id, { status: "CONFIRMED" }, 1);
    expect(again.status).toBe("CONFIRMED");
    expect(stockOf(1)).toBe(4);
  });
});

describe("role separation (requireRole)", () => {
  const run = (user) => {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();
    requireRole("admin")({ user, ip: "127.0.0.1", headers: {}, originalUrl: "/x" }, res, next);
    return { res, next };
  };

  test("admin passes", () => {
    const { next, res } = run({ id: 1, role: "admin" });
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
  test("regular user gets 403", () => {
    const { next, res } = run({ id: 2, role: "user" });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });
  test("anonymous gets 401", () => {
    const { next, res } = run(undefined);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});
