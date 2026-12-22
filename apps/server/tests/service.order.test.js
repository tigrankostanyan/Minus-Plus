"use strict";

const mockTx = {
  LOCK: { UPDATE: "UPDATE" },
  commit: jest.fn(async () => {}),
  rollback: jest.fn(async () => {}),
};

const mockRunInTransaction = jest.fn(async (work) => work(mockTx));
const mockCacheDel = jest.fn(async () => {});
const mockBroadcastAdminOrderEvent = jest.fn();

const mockOrderModel = {
  findOne: jest.fn(),
  findAll: jest.fn(),
  findByPk: jest.fn(),
  create: jest.fn(),
};
const mockOrderItemModel = {
  bulkCreate: jest.fn(async () => []),
  findAll: jest.fn(async () => []),
};
const mockProductModel = {
  findOne: jest.fn(),
  findAll: jest.fn(),
};
const mockDealModel = {
  findAll: jest.fn(async () => []),
};
const mockContactModel = {
  findOne: jest.fn(async () => ({ freeDeliveryThreshold: 10000, deliveryFee: 800 })),
};
const mockRepo = {
  findById: jest.fn(),
  findAndCountAll: jest.fn(),
  syncOrderSearchTokens: jest.fn(async () => {}),
  hasUnindexedOrders: jest.fn(async () => false),
  findSearchCandidateIds: jest.fn(async () => ({ ids: [], overflow: false })),
  fetchOrderSearchChunk: jest.fn(async () => []),
};

jest.mock("../src/utils/transaction", () => ({
  runInTransaction: (...args) => mockRunInTransaction(...args),
}));
jest.mock("../src/utils/cache", () => ({
  del: (...args) => mockCacheDel(...args),
}));
jest.mock("../src/lib/sse", () => ({
  broadcastAdminOrderEvent: (...args) => mockBroadcastAdminOrderEvent(...args),
}));
jest.mock("../src/repositories/orderRepository", () => mockRepo);
jest.mock("../src/models", () => ({
  Sequelize: {
    Op: {
      or: Symbol("or"),
      and: Symbol("and"),
      gt: Symbol("gt"),
      lt: Symbol("lt"),
      like: Symbol("like"),
    },
  },
  models: {
    Order: mockOrderModel,
    OrderItem: mockOrderItemModel,
    Product: mockProductModel,
    Deal: mockDealModel,
    Contact: mockContactModel,
  },
}));

const orderService = require("../src/services/order.service");

function makeProduct(overrides = {}) {
  const obj = {
    id: 1,
    sku: "pm-1",
    name: "Լավաշ",
    price: 1000,
    unit: "1 հատ",
    packOptions: ["1 հատ"],
    stock: 10,
    isActive: true,
    image: null,
    update: jest.fn(async function (vals) {
      Object.assign(this, vals);
      return this;
    }),
    ...overrides,
  };
  return obj;
}

const baseOrderBody = {
  customerName: "Արամ Պետրոսյան",
  phone: "091234567",
  address: "Արթիկ, Աբովյան 1",
  deliveryDistrict: "Ք․ Արթիկ",
  payment: "cash",
  notes: "Զանգել դռան զանգը",
  items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 2 }],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockContactModel.findOne.mockResolvedValue({
    freeDeliveryThreshold: 10000,
    deliveryFee: 800,
    defaultDeliveryDistrict: "Ք․ Արթիկ",
    deliveryDistricts: [],
  });
  mockDealModel.findAll.mockResolvedValue([]);
  mockRepo.syncOrderSearchTokens.mockResolvedValue(undefined);
  mockRepo.hasUnindexedOrders.mockResolvedValue(false);
  mockRepo.findSearchCandidateIds.mockResolvedValue({ ids: [], overflow: false });
  mockRepo.fetchOrderSearchChunk.mockResolvedValue([]);
});

describe("orderService.createOrder", () => {
  test("creates PENDING_APPROVAL order with PM-XXXX ID, null deliveryTimeframe, and valid payment", async () => {
    const p1 = makeProduct({ id: 1, sku: "pm-1", price: 1000, stock: 5 });
    const p2 = makeProduct({ id: 2, sku: "pm-2", name: "Պանիր", price: 2500, stock: 5 });
    mockOrderModel.findOne.mockResolvedValue(null);
    mockProductModel.findAll
      .mockResolvedValueOnce([p1, p2])
      .mockResolvedValueOnce([p1, p2]);
    mockOrderModel.create.mockImplementation(async (data) => ({ id: 42, ...data }));
    mockRepo.findById.mockImplementation(async () => ({
      id: 42,
      orderNumber: mockOrderModel.create.mock.calls[0][0].orderNumber,
      status: "PENDING_APPROVAL",
      deliveryTimeframe: null,
      total: 5300,
    }));

    const result = await orderService.createOrder({
      ...baseOrderBody,
      payment: "card",
      items: [
        { productId: "pm-1", quantity: 2 },
        { productId: "pm-2", quantity: 1 },
      ],
    });

    expect(mockProductModel.findOne).not.toHaveBeenCalled();
    expect(mockProductModel.findAll).toHaveBeenCalledTimes(2);
    expect(mockOrderModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        orderNumber: expect.stringMatching(/^PM-\d{4,6}$/),
        status: "PENDING_APPROVAL",
        deliveryTimeframe: null,
        paymentMethod: "card",
        notes: "Զանգել դռան զանգը",
        subtotal: 4500,
        deliveryFee: 800,
        total: 5300,
      }),
      expect.any(Object),
    );
    expect(result.status).toBe("PENDING_APPROVAL");
    expect(result.deliveryTimeframe).toBeNull();
    expect(mockBroadcastAdminOrderEvent).toHaveBeenCalledWith("order_created", result);
  });

  test("rejects unsupported payment methods with 400", async () => {
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        payment: "bitcoin",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test("ignores expired deals (endsAt in the past) and applies active deals", async () => {
    const p1 = makeProduct({ id: 1, sku: "pm-1", price: 2000, stock: 10 });
    mockOrderModel.findOne.mockResolvedValue(null);
    mockProductModel.findAll
      .mockResolvedValueOnce([p1])
      .mockResolvedValueOnce([p1]);
    mockDealModel.findAll.mockResolvedValue([
      { productId: 1, price: 500, isActive: true, endsAt: new Date(Date.now() - 60_000) },
      { productId: 1, price: 1500, isActive: true, endsAt: new Date(Date.now() + 3600_000) },
    ]);
    mockOrderModel.create.mockImplementation(async (data) => ({ id: 99, ...data }));
    mockRepo.findById.mockResolvedValue({ id: 99, subtotal: 3000 });

    await orderService.createOrder(baseOrderBody);

    expect(mockOrderModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ subtotal: 3000, total: 3800 }),
      expect.any(Object),
    );
  });

  test("replays existing order when concurrent double-submit triggers SequelizeUniqueConstraintError", async () => {
    const existingOrder = { id: 77, orderNumber: "PM-7777", idempotencyKey: "idem-race-1" };
    mockOrderModel.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existingOrder);

    const uniqueErr = new Error("Duplicate entry");
    uniqueErr.name = "SequelizeUniqueConstraintError";
    mockRunInTransaction.mockRejectedValueOnce(uniqueErr);

    const result = await orderService.createOrder({
      ...baseOrderBody,
      idempotencyKey: "idem-race-1",
    });

    expect(result).toBe(existingOrder);
    expect(mockBroadcastAdminOrderEvent).not.toHaveBeenCalled();
  });
});

describe("orderService.updateStatus (state machine & delivery timeframe)", () => {
  function makeOrder(status = "PENDING_APPROVAL", extra = {}) {
    return {
      id: 10,
      status,
      deliveryTimeframe: null,
      promoCode: null,
      statusHistory: [{ status, at: "2026-01-01T00:00:00.000Z" }],
      update: jest.fn(async function (vals) {
        Object.assign(this, vals);
        return this;
      }),
      ...extra,
    };
  }

  test("allows 1-click confirmation (PENDING_APPROVAL -> CONFIRMED) without deliveryTimeframe", async () => {
    const order = makeOrder("PENDING_APPROVAL");
    mockOrderModel.findByPk.mockResolvedValue(order);
    mockRepo.findById.mockResolvedValue(order);

    await orderService.updateStatus(10, { status: "CONFIRMED" }, 7);

    expect(order.status).toBe("CONFIRMED");
    expect(order.deliveryTimeframe).toBeNull();
    expect(order.statusHistory).toHaveLength(2);
    expect(order.statusHistory[1]).toMatchObject({
      status: "CONFIRMED",
      changedBy: 7,
    });
  });

  test("approves PENDING_APPROVAL -> CONFIRMED with deliveryTimeframe and records changedBy", async () => {
    const order = makeOrder("PENDING_APPROVAL");
    mockOrderModel.findByPk.mockResolvedValue(order);
    mockRepo.findById.mockResolvedValue(order);

    await orderService.updateStatus(
      10,
      { status: "CONFIRMED", deliveryTimeframe: "30-45 րոպե" },
      7,
    );

    expect(order.status).toBe("CONFIRMED");
    expect(order.deliveryTimeframe).toBe("30-45 րոպե");
    expect(order.statusHistory).toHaveLength(2);
    expect(order.statusHistory[1]).toMatchObject({
      status: "CONFIRMED",
      deliveryTimeframe: "30-45 րոպե",
      changedBy: 7,
    });
  });

  test("allows CONFIRMED -> OUT_FOR_DELIVERY -> DELIVERED transitions", async () => {
    const order = makeOrder("CONFIRMED", { deliveryTimeframe: "1-1.5 ժամ" });
    mockOrderModel.findByPk.mockResolvedValue(order);
    mockRepo.findById.mockResolvedValue(order);

    await orderService.updateStatus(10, { status: "OUT_FOR_DELIVERY" }, 7);
    expect(order.status).toBe("OUT_FOR_DELIVERY");

    await orderService.updateStatus(10, { status: "DELIVERED" }, 7);
    expect(order.status).toBe("DELIVERED");
  });

  test("allows 1-click forward transitions (PENDING_APPROVAL -> OUT_FOR_DELIVERY / DELIVERED)", async () => {
    const o1 = makeOrder("PENDING_APPROVAL");
    mockOrderModel.findByPk.mockResolvedValue(o1);
    mockRepo.findById.mockResolvedValue(o1);
    await orderService.updateStatus(10, { status: "OUT_FOR_DELIVERY" }, 7);
    expect(o1.status).toBe("OUT_FOR_DELIVERY");

    const o2 = makeOrder("PENDING_APPROVAL");
    mockOrderModel.findByPk.mockResolvedValue(o2);
    mockRepo.findById.mockResolvedValue(o2);
    await orderService.updateStatus(10, { status: "DELIVERED" }, 7);
    expect(o2.status).toBe("DELIVERED");
  });

  test("rejects backwards transition (OUT_FOR_DELIVERY -> CONFIRMED)", async () => {
    const order = makeOrder("OUT_FOR_DELIVERY");
    mockOrderModel.findByPk.mockResolvedValue(order);

    await expect(
      orderService.updateStatus(10, { status: "CONFIRMED", deliveryTimeframe: "2 ժամ" }, 7),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test("rejects modifying terminal status (DELIVERED / CANCELLED)", async () => {
    for (const terminal of ["DELIVERED", "CANCELLED"]) {
      const order = makeOrder(terminal);
      mockOrderModel.findByPk.mockResolvedValue(order);
      await expect(
        orderService.updateStatus(10, { status: "CONFIRMED", deliveryTimeframe: "2 ժամ" }, 7),
      ).rejects.toMatchObject({ statusCode: 400 });
    }
  });

  test("cancelling an active order restores product stock", async () => {
    const order = makeOrder("CONFIRMED");
    const product = makeProduct({ id: 1, stock: 3 });
    mockOrderModel.findByPk.mockResolvedValue(order);
    mockOrderItemModel.findAll.mockResolvedValue([{ productId: 1, quantity: 2 }]);
    mockProductModel.findAll.mockResolvedValue([product]);
    mockRepo.findById.mockResolvedValue(order);

    await orderService.updateStatus(10, { status: "CANCELLED" }, 7);

    expect(product.update).toHaveBeenCalledWith({ stock: 5 }, expect.any(Object));
    expect(order.status).toBe("CANCELLED");
  });

  test("applies pack-size multiplier on stock check, deduction, and cancellation restore", async () => {
    const cheese = makeProduct({
      id: 5,
      sku: "lori-cheese",
      price: 2000,
      unit: "500 գ",
      packOptions: ["300 գ", "500 գ", "1 կգ"],
      stock: 5,
    });
    mockOrderModel.findOne.mockResolvedValue(null);
    mockProductModel.findAll
      .mockResolvedValueOnce([cheese])
      .mockResolvedValueOnce([cheese]);
    mockOrderModel.create.mockImplementation(async (data) => ({ id: 88, ...data }));
    mockRepo.findById.mockResolvedValue({ id: 88, status: "PENDING_APPROVAL" });

    // 2 x "1 կգ" = 4 base units of "500 գ" -> stock drops from 5 to 1
    await orderService.createOrder({
      ...baseOrderBody,
      items: [{ productId: "lori-cheese", selectedPack: "1 կգ", quantity: 2 }],
    });
    expect(cheese.update).toHaveBeenCalledWith({ stock: 1 }, expect.any(Object));

    // Ordering 1 more "1 կգ" (2 base units) when stock is 1 must reject with 409
    mockProductModel.findAll
      .mockResolvedValueOnce([cheese])
      .mockResolvedValueOnce([cheese]);
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        items: [{ productId: "lori-cheese", selectedPack: "1 կգ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });

    // Cancelling restores the exact 4 base units back to 5
    const order = makeOrder("CONFIRMED");
    mockOrderModel.findByPk.mockResolvedValue(order);
    mockOrderItemModel.findAll.mockResolvedValue([
      { productId: 5, quantity: 2, selectedPack: "1 կգ" },
    ]);
    mockProductModel.findAll.mockResolvedValueOnce([cheese]);
    mockRepo.findById.mockResolvedValueOnce(order);

    await orderService.updateStatus(10, { status: "CANCELLED" }, 7);
    expect(cheese.update).toHaveBeenLastCalledWith({ stock: 5 }, expect.any(Object));
  });

  test("marks early idempotency replay with __idempotentReplay and rejects payload mismatch with 409", async () => {
    const existingOrder = {
      id: 78,
      orderNumber: "PM-7778",
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      customerName: baseOrderBody.customerName,
      phone: baseOrderBody.phone,
      address: baseOrderBody.address,
      paymentMethod: "cash",
      items: [{ productId: 1, productSku: "pm-1", selectedPack: "1 հատ", quantity: 2 }],
    };
    mockOrderModel.findOne.mockResolvedValueOnce(existingOrder);

    const replayed = await orderService.createOrder({
      ...baseOrderBody,
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
    });
    expect(replayed).toBe(existingOrder);
    expect(replayed.__idempotentReplay).toBe(true);

    mockOrderModel.findOne.mockResolvedValueOnce(existingOrder);
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        idempotencyKey: "11111111-1111-4111-8111-111111111111",
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 5 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  test("rejects non-integer quantities and aggregated quantities exceeding MAX_ITEM_QTY", async () => {
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        items: [{ productId: "pm-1", quantity: 1.5 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    const p1 = makeProduct({ id: 1, sku: "pm-1", stock: 5000 });
    mockOrderModel.findOne.mockResolvedValue(null);
    mockProductModel.findAll
      .mockResolvedValueOnce([p1])
      .mockResolvedValueOnce([p1]);
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        items: [
          { productId: "pm-1", quantity: 600 },
          { productId: "pm-1", quantity: 500 },
        ],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test("BUG-05: stores deducted stockUnits on order creation and restores exact value on cancellation even if product unit/packs changed", async () => {
    // At order time: base unit is 500 գ, customer buys 2 × 1 կգ => 4 stockUnits deducted (5 -> 1)
    const cheese = makeProduct({
      id: 5,
      sku: "pm-5",
      name: "Պանիր",
      price: 2000,
      unit: "500 գ",
      packOptions: ["500 գ", "1 կգ"],
      stock: 5,
    });
    mockOrderModel.findOne.mockResolvedValue(null);
    mockProductModel.findAll
      .mockResolvedValueOnce([cheese])
      .mockResolvedValueOnce([cheese]);
    mockOrderModel.create.mockImplementation(async (data) => ({ id: 55, ...data }));
    mockRepo.findById.mockResolvedValueOnce({ id: 55, status: "PENDING_APPROVAL" });

    await orderService.createOrder({
      ...baseOrderBody,
      items: [{ productId: "pm-5", selectedPack: "1 կգ", quantity: 2 }],
    });

    expect(mockOrderItemModel.bulkCreate).toHaveBeenCalledWith(
      [expect.objectContaining({ productId: 5, quantity: 2, stockUnits: 4 })],
      expect.any(Object),
    );
    expect(cheese.stock).toBe(1);

    // Admin later changes product unit from 500 գ to 1 կգ and removes 500 գ pack
    cheese.unit = "1 կգ";
    cheese.packOptions = ["1 կգ"];

    const order = {
      id: 55,
      status: "CONFIRMED",
      paymentStatus: "pending",
      statusHistory: [],
      update: jest.fn(async function (vals) {
        Object.assign(this, vals);
        return this;
      }),
    };
    mockOrderModel.findByPk.mockResolvedValueOnce(order);
    mockOrderItemModel.findAll.mockResolvedValueOnce([
      { productId: 5, quantity: 2, selectedPack: "1 կգ", stockUnits: 4 },
    ]);
    mockProductModel.findAll.mockResolvedValueOnce([cheese]);
    mockRepo.findById.mockResolvedValueOnce(order);

    await orderService.updateStatus(55, { status: "CANCELLED" }, 7);
    // Must restore exact stored stockUnits (4), NOT recalculated 2!
    expect(cheese.update).toHaveBeenLastCalledWith({ stock: 5 }, expect.any(Object));
  });

  test("BUG-07: validates Armenian phone and deliveryDistrict against allowed Contact districts", async () => {
    mockContactModel.findOne.mockResolvedValue({
      freeDeliveryThreshold: 10000,
      deliveryFee: 800,
      deliveryDistricts: ["Ք․ Արթիկ", "Հառիճ", "Նահապետավան"],
    });

    // Rejects invalid / fake phone numbers
    await expect(
      orderService.createOrder({ ...baseOrderBody, phone: "099999999" }),
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      orderService.createOrder({ ...baseOrderBody, phone: "1234567" }),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Rejects unsupported delivery district
    await expect(
      orderService.createOrder({ ...baseOrderBody, deliveryDistrict: "Անհայտ Գյուղ" }),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Accepts allowed delivery district
    const p1 = makeProduct({ id: 1, sku: "pm-1", stock: 10 });
    mockOrderModel.findOne.mockResolvedValue(null);
    mockProductModel.findAll
      .mockResolvedValueOnce([p1])
      .mockResolvedValueOnce([p1]);
    mockOrderModel.create.mockImplementation(async (data) => ({ id: 88, ...data }));
    mockRepo.findById.mockResolvedValueOnce({ id: 88, deliveryDistrict: "Հառիճ" });

    const created = await orderService.createOrder({
      ...baseOrderBody,
      phone: "+374 91 234567",
      deliveryDistrict: "Հառիճ",
    });
    expect(created.deliveryDistrict).toBe("Հառիճ");
  });

  test("BUG-09: listOrders searches encrypted address and partial phone when PII encryption is enabled", async () => {
    const prevKey = process.env.PII_ENCRYPTION_KEY;
    process.env.PII_ENCRYPTION_KEY = "a".repeat(64);
    try {
      const candidateRows = [
        {
          id: 101,
          orderNumber: "PM-1001",
          customerName: "Արամ",
          phone: "091234567",
          address: "Աբովյան փողոց 15",
          deliveryDistrict: "Ք․ Արթիկ",
          locationResolvedAddress: null,
        },
        {
          id: 102,
          orderNumber: "PM-1002",
          customerName: "Անի",
          phone: "094888777",
          address: "Շիրակի 22",
          deliveryDistrict: "Հառիճ",
          locationResolvedAddress: null,
        },
      ];
      mockRepo.fetchOrderSearchChunk.mockResolvedValueOnce(candidateRows);
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({
        ids: [101, 102],
        overflow: false,
      });
      mockRepo.findAndCountAll.mockResolvedValueOnce({
        count: 1,
        rows: [candidateRows[0]],
      });

      const byAddr = await orderService.listOrders({ q: "Աբովյան", page: 1, limit: 20 });
      expect(byAddr.total).toBe(1);
      expect(byAddr.orders).toHaveLength(1);
      expect(byAddr.orders[0].id).toBe(101);
      expect(mockRepo.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: [101] } }),
      );

      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({
        ids: [102],
        overflow: false,
      });
      mockRepo.fetchOrderSearchChunk.mockResolvedValueOnce([candidateRows[1]]);
      mockRepo.findAndCountAll.mockResolvedValueOnce({
        count: 1,
        rows: [candidateRows[1]],
      });

      const byPartialPhone = await orderService.listOrders({ q: "8887", page: 1, limit: 20 });
      expect(byPartialPhone.total).toBe(1);
      expect(byPartialPhone.orders[0].id).toBe(102);
    } finally {
      if (prevKey === undefined) delete process.env.PII_ENCRYPTION_KEY;
      else process.env.PII_ENCRYPTION_KEY = prevKey;
    }
  });

  test("BUG-11: legacy order with null stockUnits restores accurately even when base unit was removed from packOptions, and removeOrder restores stored stockUnits", async () => {
    const cheese = makeProduct({
      id: 9,
      unit: "500 գ",
      packOptions: ["1 կգ", "2 կգ"], // base unit removed from packOptions
      stock: 2,
    });
    const order = makeOrder("CONFIRMED", { id: 901 });
    mockOrderModel.findByPk.mockResolvedValueOnce(order);
    mockOrderItemModel.findAll.mockResolvedValueOnce([
      { productId: 9, quantity: 3, selectedPack: "1 կգ", stockUnits: null },
    ]);
    mockProductModel.findAll.mockResolvedValueOnce([cheese]);
    mockRepo.findById.mockResolvedValueOnce(order);

    await orderService.updateStatus(901, { status: "CANCELLED" }, 7);
    // 3 × 1 կգ relative to base unit 500 գ = 6 units (2 + 6 = 8), NOT 3
    expect(cheese.update).toHaveBeenCalledWith({ stock: 8 }, expect.any(Object));

    // removeOrder also honors stored stockUnits after unit/packOptions changed
    cheese.unit = "1 կգ";
    cheese.packOptions = ["1 կգ"];
    cheese.stock = 1;
    const activeOrder = makeOrder("PENDING_APPROVAL", { id: 902 });
    mockOrderModel.findByPk.mockResolvedValueOnce(activeOrder);
    mockOrderItemModel.findAll.mockResolvedValueOnce([
      { productId: 9, quantity: 2, selectedPack: "1 կգ", stockUnits: 4 },
    ]);
    mockProductModel.findAll.mockResolvedValueOnce([cheese]);

    await orderService.removeOrder(902);
    expect(cheese.update).toHaveBeenLastCalledWith({ stock: 5 }, expect.any(Object));
    expect(activeOrder.update).toHaveBeenCalledWith(
      expect.objectContaining({ deletedAt: expect.any(Date) }),
      expect.any(Object),
    );
  });

  test("BUG-12: uses admin defaultDeliveryDistrict and validates strictly when deliveryDistricts is empty", async () => {
    // 1. Default district in list (not first element)
    expect(
      orderService.resolveDeliveryDistrict("", {
        defaultDeliveryDistrict: "Հառիճ",
        deliveryDistricts: ["Ք․ Արթիկ", "Հառիճ", "Նահապետավան"],
      }),
    ).toBe("Հառիճ");

    // 2. Default not in list falls back to first configured district
    expect(
      orderService.resolveDeliveryDistrict("", {
        defaultDeliveryDistrict: "Հին Գյուղ",
        deliveryDistricts: ["Պեմզաշեն", "Հառիճ"],
      }),
    ).toBe("Պեմզաշեն");

    // 3. Empty deliveryDistricts uses admin defaultDeliveryDistrict
    expect(
      orderService.resolveDeliveryDistrict("", {
        defaultDeliveryDistrict: "Ք․ Մարալիկ",
        deliveryDistricts: [],
      }),
    ).toBe("Ք․ Մարալիկ");

    // 4. Empty deliveryDistricts accepts exact admin defaultDeliveryDistrict
    expect(
      orderService.resolveDeliveryDistrict("Ք․ Մարալիկ", {
        defaultDeliveryDistrict: "Ք․ Մարալիկ",
        deliveryDistricts: [],
      }),
    ).toBe("Ք․ Մարալիկ");

    // 5. Empty deliveryDistricts rejects arbitrary unconfigured district with 400
    expect(() =>
      orderService.resolveDeliveryDistrict("Երևան", {
        defaultDeliveryDistrict: "Ք․ Մարալիկ",
        deliveryDistricts: [],
      }),
    ).toThrow(expect.objectContaining({ statusCode: 400 }));

    // 6. Missing Contact/default falls back to Ք․ Արթիկ
    expect(orderService.resolveDeliveryDistrict("", {})).toBe("Ք․ Արթիկ");

    // 7. End-to-end createOrder persists admin defaultDeliveryDistrict when omitted
    mockContactModel.findOne.mockResolvedValueOnce({
      freeDeliveryThreshold: 10000,
      deliveryFee: 800,
      defaultDeliveryDistrict: "Ք․ Մարալիկ",
      deliveryDistricts: [],
    });
    const p1 = makeProduct({ id: 1, sku: "pm-1", stock: 10 });
    mockOrderModel.findOne.mockResolvedValue(null);
    mockProductModel.findAll.mockResolvedValueOnce([p1]).mockResolvedValueOnce([p1]);
    mockOrderModel.create.mockImplementation(async (data) => ({ id: 120, ...data }));
    mockRepo.findById.mockResolvedValueOnce({ id: 120, deliveryDistrict: "Ք․ Մարալիկ" });

    const { deliveryDistrict: _omit, ...bodyWithoutDistrict } = baseOrderBody;
    const created = await orderService.createOrder(bodyWithoutDistrict);
    expect(mockOrderModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryDistrict: "Ք․ Մարալիկ" }),
      expect.any(Object),
    );
    expect(created.deliveryDistrict).toBe("Ք․ Մարալիկ");

    // 8. End-to-end createOrder rejects unsupported district when deliveryDistricts is null
    mockContactModel.findOne.mockResolvedValueOnce({
      freeDeliveryThreshold: 10000,
      deliveryFee: 800,
      defaultDeliveryDistrict: "Ք․ Մարալիկ",
      deliveryDistricts: null,
    });
    await expect(
      orderService.createOrder({ ...baseOrderBody, deliveryDistrict: "Չսպասարկվող" }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test("BUG-13: Tier 1 pagination, unindexed merging, lazy decryption, and Tier 2 bounded chunk streaming", async () => {
    const pii = require("../src/lib/piiCrypto");
    const prevKey = process.env.PII_ENCRYPTION_KEY;
    process.env.PII_ENCRYPTION_KEY = "b".repeat(64);
    try {
      const makeEncryptedRow = (id, overrides = {}) => ({
        id,
        orderNumber: `PM-${1000 + id}`,
        customerName: "Արամ",
        phone: pii.encryptPii("091234567"),
        address: pii.encryptPii("Աբովյան 10"),
        deliveryDistrict: "Ք․ Արթիկ",
        locationResolvedAddress: null,
        createdAt: new Date(Date.UTC(2026, 11, 22, 12, 0, id)),
        ...overrides,
      });

      // A. Tier 1 pagination + unindexed row merge
      const indexedRows = [
        makeEncryptedRow(5, { address: pii.encryptPii("Գարեգին Նժդեհ 5") }),
        makeEncryptedRow(3, { address: pii.encryptPii("Գարեգին Նժդեհ 3") }),
      ];
      const unindexedRow = makeEncryptedRow(4, { address: pii.encryptPii("Գարեգին Նժդեհ 4") });
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [5, 3], overflow: false });
      mockRepo.hasUnindexedOrders.mockResolvedValueOnce(true);
      mockRepo.fetchOrderSearchChunk
        .mockResolvedValueOnce([unindexedRow]) // unindexed scan
        .mockResolvedValueOnce([indexedRows[0], unindexedRow, indexedRows[1]]); // candidate chunk
      mockRepo.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [unindexedRow] });

      const page2 = await orderService.listOrders({ q: "Նժդեհ", page: 2, limit: 1 });
      expect(page2.total).toBe(3);
      expect(page2.orders).toHaveLength(1);
      expect(page2.orders[0].id).toBe(4);
      expect(mockRepo.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: [4] }, limit: 1, offset: 0 }),
      );

      // Out-of-range page returns empty orders with accurate total
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [5, 3], overflow: false });
      mockRepo.hasUnindexedOrders.mockResolvedValueOnce(false);
      mockRepo.fetchOrderSearchChunk.mockResolvedValueOnce(indexedRows);
      const page99 = await orderService.listOrders({ q: "Նժդեհ", page: 99, limit: 10 });
      expect(page99.total).toBe(2);
      expect(page99.orders).toEqual([]);

      // B. Lazy decryption: matching plaintext orderNumber avoids calling decryptPii
      const decryptSpy = jest.spyOn(pii, "decryptPii");
      const plainMatchRow = makeEncryptedRow(7, { orderNumber: "PM-777888" });
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [7], overflow: false });
      mockRepo.fetchOrderSearchChunk.mockResolvedValueOnce([plainMatchRow]);
      mockRepo.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [plainMatchRow] });

      const byOrderNo = await orderService.listOrders({ q: "PM-777888", page: 1, limit: 10 });
      expect(byOrderNo.total).toBe(1);
      expect(decryptSpy).not.toHaveBeenCalled();
      decryptSpy.mockRestore();

      // C. Tier 2 bounded chunk streaming on overflow (2 chunks: 500 + 2 rows)
      const chunk1 = Array.from({ length: 500 }, (_, i) =>
        makeEncryptedRow(1000 - i, {
          address: pii.encryptPii(i === 10 || i === 250 ? "Մասիս 9" : "Այլ 1"),
        }),
      );
      const chunk2 = [
        makeEncryptedRow(2, { address: pii.encryptPii("Մասիս 9") }),
        makeEncryptedRow(1, { address: pii.encryptPii("Այլ 1") }),
      ];
      mockRepo.fetchOrderSearchChunk.mockClear();
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [], overflow: true });
      mockRepo.fetchOrderSearchChunk
        .mockResolvedValueOnce(chunk1)
        .mockResolvedValueOnce(chunk2);
      mockRepo.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [chunk2[0]] });

      const streamRes = await orderService.listOrders({ q: "Մասիս", page: 3, limit: 1 });
      expect(mockRepo.fetchOrderSearchChunk).toHaveBeenCalledTimes(2);
      expect(streamRes.total).toBe(3);
      expect(streamRes.orders[0].id).toBe(2);
    } finally {
      if (prevKey === undefined) delete process.env.PII_ENCRYPTION_KEY;
      else process.env.PII_ENCRYPTION_KEY = prevKey;
    }
  });

  const pii = require("../src/lib/piiCrypto");
  describe("BUG-14: short / non-phone queries on encrypted orders", () => {
    const prevKey = process.env.PII_ENCRYPTION_KEY;
    beforeEach(() => {
      process.env.PII_ENCRYPTION_KEY = "a".repeat(64);
    });
    afterEach(() => {
      if (prevKey === undefined) delete process.env.PII_ENCRYPTION_KEY;
      else process.env.PII_ENCRYPTION_KEY = prevKey;
    });

    const row = (id, o = {}) => ({
      id,
      orderNumber: `PM-${id}`,
      customerName: "Other",
      phone: pii.encryptPii("091234567"),
      address: pii.encryptPii("Street 1"),
      deliveryDistrict: "X",
      locationResolvedAddress: null,
      createdAt: new Date(Date.UTC(2026, 11, 22, 12, 0, id)),
      ...o,
    });

    test.each([
      ["Armenian 2 chars", "Աբ", { address: "Աբովյան 5" }],
      ["Armenian 1 char", "Ա", { customerName: "Արամ" }],
      ["Latin 2 chars", "ab", { address: "Abovyan 5" }],
      ["numeric 2 digits", "91", {}],
    ])("%s falls back to bounded streaming without blind index", async (_n, q, over) => {
      const match = row(7, over);
      mockRepo.fetchOrderSearchChunk.mockResolvedValueOnce([row(8, { phone: pii.encryptPii("055000000") }), match]);
      mockRepo.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [match] });

      const res = await orderService.listOrders({ q, page: 1, limit: 10 });

      expect(mockRepo.findSearchCandidateIds).not.toHaveBeenCalled();
      const args = mockRepo.fetchOrderSearchChunk.mock.calls[0][0];
      expect(args.tokenFilter).toBeNull();
      expect(args.limit).toBeLessThanOrEqual(500);
      expect(res.total).toBe(1);
      expect(res.orders[0].id).toBe(7);
    });

    test("non-phone text query never passes phoneBlindIndex", async () => {
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [], overflow: false });
      await orderService.listOrders({ q: "Աբովյան", page: 1, limit: 10 });
      expect(mockRepo.findSearchCandidateIds.mock.calls[0][0].phoneBlindIndex).toBeNull();
    });

    test("phone-like query still uses phoneBlindIndex", async () => {
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [], overflow: false });
      await orderService.listOrders({ q: "091234567", page: 1, limit: 10 });
      expect(mockRepo.findSearchCandidateIds.mock.calls[0][0].phoneBlindIndex).toEqual(expect.any(String));
    });
  });
});
