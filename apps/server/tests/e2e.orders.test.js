"use strict";

/**
 * End-to-end (HTTP) scenarios: real Express request pipeline + real order controller/services/requireRole,
 * isolated in-memory data. Customer places an order over HTTP, admin confirms/cancels, role gates enforced.
 */

process.env.NODE_ENV = "test";

jest.mock("../src/models", () => require("./helpers/fakeShop").modelsMock);
jest.mock("../src/utils/transaction", () => require("./helpers/fakeShop").transactionMock);
jest.mock("../src/repositories/orderRepository", () => require("./helpers/fakeShop").repoMock);
jest.mock("../src/lib/sse", () => ({ broadcastAdminOrderEvent: jest.fn() }));
jest.mock("../src/utils/notify", () => ({ notifyNewOrder: jest.fn(async () => {}) }));
jest.mock("../src/utils/redisClient", () => ({
  get: async () => null,
  set: async () => "OK",
  del: async () => {},
}));

const express = require("express");
const request = require("supertest");
const { resetShop, addProduct, state } = require("./helpers/fakeShop");
const ctrl = require("../src/controllers/order");
const { requireRole } = require("../src/middleware/authorization");

function buildApp() {
  const app = express();
  app.use(express.json());
  // Test identity: x-test-role header stands in for the session (authenticate has its own suites).
  app.use((req, _res, next) => {
    const role = req.get("x-test-role");
    if (role) req.user = { id: role === "admin" ? 1 : 2, role };
    req.time = Date.now();
    next();
  });
  app.post("/api/v1/orders", ctrl.createOrder);
  app.get("/api/v1/orders", requireRole("admin"), ctrl.getOrders);
  app.patch("/api/v1/orders/:id/status", requireRole("admin"), ctrl.updateOrderStatus);
  app.delete("/api/v1/orders/:id", requireRole("admin"), ctrl.deleteOrder);
  app.use((err, _req, res, _next) => {
    res.status(err.statusCode || 500).json({ status: err.status || "error", message: err.message });
  });
  return app;
}

const body = (items, extra = {}) => ({
  customerName: "Արամ Պետրոսյան",
  phone: "091234567",
  address: "Արթիկ, Աբովյան 1",
  deliveryDistrict: "Ք․ Արթիկ",
  payment: "cash",
  items,
  ...extra,
});

let app;
beforeEach(() => {
  resetShop();
  app = buildApp();
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("e2e: customer checkout -> admin lifecycle", () => {
  test("full flow: order, confirm, cancel returns stock", async () => {
    addProduct({ id: 1, price: 4000, stock: 5 });

    const created = await request(app)
      .post("/api/v1/orders")
      .send(body([{ productId: "pm-1", quantity: 2, expectedUnitPrice: 4000 }]));
    expect(created.status).toBe(201);
    expect(created.body.order.total).toBe(8800); // 8000 + 800 delivery
    expect(created.body.order).not.toHaveProperty("phoneBlindIndex");
    expect(created.body.order).not.toHaveProperty("searchTokenVersion");
    expect(created.body.order).not.toHaveProperty("idempotencyKey");
    expect(created.body.order).not.toHaveProperty("trackingToken");
    expect(state.products.get(1).stock).toBe(3);

    const id = created.body.order.id;
    const confirmed = await request(app)
      .patch(`/api/v1/orders/${id}/status`)
      .set("x-test-role", "admin")
      .send({ status: "CONFIRMED" });
    expect(confirmed.status).toBe(200);

    const cancelled = await request(app)
      .patch(`/api/v1/orders/${id}/status`)
      .set("x-test-role", "admin")
      .send({ status: "CANCELLED" });
    expect(cancelled.status).toBe(200);
    expect(state.products.get(1).stock).toBe(5);
  });

  test("boundary totals over HTTP: 9,999 pays delivery, 10,000 and 10,001 do not", async () => {
    const fees = [];
    for (const price of [9999, 10000, 10001]) {
      resetShop();
      addProduct({ id: 1, price });
      const res = await request(app).post("/api/v1/orders").send(body([{ productId: "pm-1", quantity: 1 }]));
      expect(res.status).toBe(201);
      fees.push(res.body.order.deliveryFee);
    }
    expect(fees).toEqual([800, 0, 0]);
  });

  test("sold-out, priceless and unserved-district requests return clean 4xx errors", async () => {
    addProduct({ id: 1, stock: 0 });
    addProduct({ id: 2, price: 0 });
    addProduct({ id: 3 });
    const soldOut = await request(app).post("/api/v1/orders").send(body([{ productId: "pm-1", quantity: 1 }]));
    expect(soldOut.status).toBe(409);
    const noPrice = await request(app).post("/api/v1/orders").send(body([{ productId: "pm-2", quantity: 1 }]));
    expect(noPrice.status).toBe(400);
    const badZone = await request(app)
      .post("/api/v1/orders")
      .send(body([{ productId: "pm-3", quantity: 1 }], { deliveryDistrict: "Ք․ Երևան" }));
    expect(badZone.status).toBe(400);
    expect(state.orders).toHaveLength(0);
  });

  test("idempotent double submit over HTTP returns the same order once", async () => {
    addProduct({ id: 1, stock: 4 });
    const payload = body([{ productId: "pm-1", quantity: 1 }], {
      idempotencyKey: "2f6c1b0e-7c1f-4d2a-9a43-0d2f6f1c8b11",
    });
    const a = await request(app).post("/api/v1/orders").send(payload);
    const b = await request(app).post("/api/v1/orders").send(payload);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(b.body.order.id).toBe(a.body.order.id);
    expect(state.orders).toHaveLength(1);
    expect(state.products.get(1).stock).toBe(3);
  });

  test("simultaneous HTTP orders for the last unit: one 201, one 409", async () => {
    addProduct({ id: 1, stock: 1 });
    const payload = body([{ productId: "pm-1", quantity: 1 }]);
    const [a, b] = await Promise.all([
      request(app).post("/api/v1/orders").send(payload),
      request(app).post("/api/v1/orders").send(payload),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(state.products.get(1).stock).toBe(0);
  });
});

describe("e2e: admin vs regular user permissions", () => {
  let orderId;
  beforeEach(async () => {
    addProduct({ id: 1, stock: 5 });
    const res = await request(app).post("/api/v1/orders").send(body([{ productId: "pm-1", quantity: 1 }]));
    orderId = res.body.order.id;
  });

  test.each([
    ["anonymous", undefined, 401],
    ["regular user", "user", 403],
  ])("%s cannot read, change or delete orders", async (_label, role, expected) => {
    const set = (r) => (role ? r.set("x-test-role", role) : r);
    expect((await set(request(app).get("/api/v1/orders"))).status).toBe(expected);
    expect(
      (await set(request(app).patch(`/api/v1/orders/${orderId}/status`).send({ status: "CANCELLED" }))).status,
    ).toBe(expected);
    expect((await set(request(app).delete(`/api/v1/orders/${orderId}`))).status).toBe(expected);
    expect(state.orders[0].status).toBe("PENDING_APPROVAL");
    expect(state.products.get(1).stock).toBe(4);
  });

  test("admin can delete an order and stock is returned", async () => {
    const res = await request(app).delete(`/api/v1/orders/${orderId}`).set("x-test-role", "admin");
    expect(res.status).toBe(200);
    expect(state.products.get(1).stock).toBe(5);
  });
});
