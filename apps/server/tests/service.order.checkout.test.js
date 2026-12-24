"use strict";

const {
  orderService,
  makeProduct,
  baseOrderBody,
  resetOrderMocks,
  mocks: {
    mockRunInTransaction,
    mockBroadcastAdminOrderEvent,
    mockOrderModel,
    mockProductModel,
    mockDealModel,
    mockContactModel,
    mockRepo,
  },
} = require("./helpers/orderTestHelpers");

beforeEach(resetOrderMocks);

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

  test("BUG-07: validates Armenian phone and deliveryDistrict against allowed Contact districts", async () => {
    mockContactModel.findOne.mockResolvedValue({
      freeDeliveryThreshold: 10000,
      deliveryFee: 800,
      deliveryDistricts: ["Ք․ Արթիկ", "Հառիճ", "Նահապետավան"],
    });

    await expect(
      orderService.createOrder({ ...baseOrderBody, phone: "099999999" }),
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      orderService.createOrder({ ...baseOrderBody, phone: "1234567" }),
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      orderService.createOrder({ ...baseOrderBody, deliveryDistrict: "Անհայտ Գյուղ" }),
    ).rejects.toMatchObject({ statusCode: 400 });

    const p1 = makeProduct({ id: 1, sku: "pm-1", stock: 10 });
    mockOrderModel.findOne.mockResolvedValue(null);
    mockProductModel.findAll
      .mockResolvedValueOnce([p1])
      .mockResolvedValueOnce([p1]);
    mockOrderModel.create.mockImplementation(async (data) => ({ id: 88, ...data }));
    mockRepo.findById.mockResolvedValueOnce({ id: 88, deliveryDistrict: "Հառիճ" });

    const created = await orderService.createOrder({
      ...baseOrderBody,
      address: "Հառիճ, 1-ին փողոց 5",
      phone: "+374 91 234567",
      deliveryDistrict: "Հառիճ",
    });
    expect(created.deliveryDistrict).toBe("Հառիճ");
  });

  test("BUG-12: uses admin defaultDeliveryDistrict and validates strictly when deliveryDistricts is empty", async () => {
    expect(
      orderService.resolveDeliveryDistrict("", {
        defaultDeliveryDistrict: "Հառիճ",
        deliveryDistricts: ["Ք․ Արթիկ", "Հառիճ", "Նահապետավան"],
      }),
    ).toBe("Հառիճ");

    expect(
      orderService.resolveDeliveryDistrict("", {
        defaultDeliveryDistrict: "Հին Գյուղ",
        deliveryDistricts: ["Պեմզաշեն", "Հառիճ"],
      }),
    ).toBe("Պեմզաշեն");

    expect(
      orderService.resolveDeliveryDistrict("", {
        defaultDeliveryDistrict: "Ք․ Մարալիկ",
        deliveryDistricts: [],
      }),
    ).toBe("Ք․ Մարալիկ");

    expect(
      orderService.resolveDeliveryDistrict("Ք․ Մարալիկ", {
        defaultDeliveryDistrict: "Ք․ Մարալիկ",
        deliveryDistricts: [],
      }),
    ).toBe("Ք․ Մարալիկ");

    expect(() =>
      orderService.resolveDeliveryDistrict("Երևան", {
        defaultDeliveryDistrict: "Ք․ Մարալիկ",
        deliveryDistricts: [],
      }),
    ).toThrow(expect.objectContaining({ statusCode: 400 }));

    expect(orderService.resolveDeliveryDistrict("", {})).toBe("Ք․ Արթիկ");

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
    const created = await orderService.createOrder({
      ...bodyWithoutDistrict,
      address: "Կենտրոնական փողոց 1",
    });
    expect(mockOrderModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ deliveryDistrict: "Ք․ Մարալիկ" }),
      expect.any(Object),
    );
    expect(created.deliveryDistrict).toBe("Ք․ Մարալիկ");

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

  test("rejects order when any item has 0 or invalid price (even alongside priced items)", async () => {
    const priced = makeProduct({ id: 1, sku: "pm-1", name: "Egoo", price: 680, stock: 10 });
    const zeroPriced = makeProduct({ id: 2, sku: "pm-2", name: "ABC", price: 0, stock: 10 });
    mockOrderModel.findOne.mockResolvedValue(null);
    mockProductModel.findAll
      .mockResolvedValueOnce([priced, zeroPriced])
      .mockResolvedValueOnce([priced, zeroPriced]);

    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        items: [
          { productId: "pm-1", quantity: 1, selectedPack: "1 հատ" },
          { productId: "pm-2", quantity: 2, selectedPack: "1 հատ" },
        ],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(priced.update).not.toHaveBeenCalled();
    expect(zeroPriced.update).not.toHaveBeenCalled();
    expect(mockOrderModel.create).not.toHaveBeenCalled();
    expect(mockBroadcastAdminOrderEvent).not.toHaveBeenCalled();
  });
});
