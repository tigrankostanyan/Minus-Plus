"use strict";

const {
  orderService,
  makeProduct,
  makeOrder,
  baseOrderBody,
  resetOrderMocks,
  mocks: {
    mockOrderModel,
    mockOrderItemModel,
    mockProductModel,
    mockRepo,
  },
} = require("./helpers/orderTestHelpers");

beforeEach(resetOrderMocks);

describe("orderService.updateStatus (state machine, stock & delivery timeframe)", () => {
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

    // 2 x 1 kg = 4 base units of 500 g -> stock drops from 5 to 1
    await orderService.createOrder({
      ...baseOrderBody,
      items: [{ productId: "lori-cheese", selectedPack: "1 կգ", quantity: 2 }],
    });
    expect(cheese.update).toHaveBeenCalledWith({ stock: 1 }, expect.any(Object));

    mockProductModel.findAll
      .mockResolvedValueOnce([cheese])
      .mockResolvedValueOnce([cheese]);
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        items: [{ productId: "lori-cheese", selectedPack: "1 կգ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });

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

  test("BUG-05: stores deducted stockUnits on order creation and restores exact value on cancellation even if product unit/packs changed", async () => {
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
    // Must restore exact stored stockUnits (4), not recalculated 2
    expect(cheese.update).toHaveBeenLastCalledWith({ stock: 5 }, expect.any(Object));
  });

  test("BUG-11: legacy order with null stockUnits restores accurately even when base unit was removed from packOptions, and removeOrder restores stored stockUnits", async () => {
    const cheese = makeProduct({
      id: 9,
      unit: "500 գ",
      packOptions: ["1 կգ", "2 կգ"],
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
    expect(cheese.update).toHaveBeenCalledWith({ stock: 8 }, expect.any(Object));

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
});
