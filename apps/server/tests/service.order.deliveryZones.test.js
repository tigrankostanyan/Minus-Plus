"use strict";

const {
  orderService,
  makeProduct,
  baseOrderBody,
  resetOrderMocks,
  mocks: {
    mockOrderModel,
    mockProductModel,
    mockContactModel,
    mockRepo,
  },
} = require("./helpers/orderTestHelpers");
const {
  formatOrderTelegramText,
  formatOrderWhatsAppText,
} = require("../src/utils/notify");

const SERVED_CONTACT = {
  freeDeliveryThreshold: 10000,
  deliveryFee: 800,
  defaultDeliveryDistrict: "Ք․ Արթիկ",
  deliveryDistricts: ["Ք․ Արթիկ", "Հառիճ", "Նահապետավան"],
};

beforeEach(() => {
  resetOrderMocks();
  mockContactModel.findOne.mockResolvedValue(SERVED_CONTACT);
});

function setupOrderCreateMock(price = 680, stock = 20) {
  const p = makeProduct({ id: 1, sku: "pm-1", name: "Egoo", price, stock });
  mockOrderModel.findOne.mockResolvedValue(null);
  mockProductModel.findAll.mockResolvedValueOnce([p]).mockResolvedValueOnce([p]);
  mockOrderModel.create.mockImplementation(async (data) => ({ id: 201, ...data }));
  mockRepo.findById.mockImplementation(async () => {
    const data = mockOrderModel.create.mock.calls[0][0];
    return { id: 201, ...data };
  });
  return p;
}

describe("PM-08 server delivery zones & address deduplication", () => {
  test("accepts Artik order and strips redundant leading city prefix while preserving street details", async () => {
    setupOrderCreateMock(680, 10);

    const created = await orderService.createOrder({
      ...baseOrderBody,
      deliveryDistrict: "Ք․ Արթիկ",
      address: "Արթիկ, Աբովյան փող․ 12, բն․ 5",
      items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
    });

    expect(created.deliveryDistrict).toBe("Ք․ Արթիկ");
    expect(created.address).toBe("Աբովյան փող․ 12, բն․ 5");
    expect(created.deliveryFee).toBe(800);
    expect(created.total).toBe(1480);
  });

  test("accepts second served zone (Հառիճ) with prefix stripping and rejects non-canonical district spelling", async () => {
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        deliveryDistrict: "գ. Հառիճ",
        address: "Գ․ Հառիճ, 1-ին փողոց 7, տուն 3",
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 2 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    setupOrderCreateMock(1000, 10);

    const created = await orderService.createOrder({
      ...baseOrderBody,
      deliveryDistrict: "Հառիճ",
      address: "Գ․ Հառիճ, 1-ին փողոց 7, տուն 3",
      items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 2 }],
    });

    expect(created.deliveryDistrict).toBe("Հառիճ");
    expect(created.address).toBe("1-ին փողոց 7, տուն 3");
    expect(created.deliveryFee).toBe(800);
    expect(created.total).toBe(2800);
  });

  test("rejects PM-08 repro: Yerevan address with Artik district and Yerevan district", async () => {
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        deliveryDistrict: "Ք․ Արթիկ",
        address: "Երևան, QA փորձնական հասցե, բն. 42",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        deliveryDistrict: "Երևան",
        address: "Աբովյան փող․ 10",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test("rejects unknown settlements and unknown prefixed/street-delimited addresses", async () => {
    for (const payload of [
      { deliveryDistrict: "Անհայտ գյուղ", address: "1-ին փողոց 5" },
      { deliveryDistrict: "Ք․ Արթիկ", address: "Ք․ Անհայտ, 1-ին փողոց 5" },
      { deliveryDistrict: "Ք․ Արթիկ", address: "Տեստգյուղ, Աբովյան փողոց 5" },
    ]) {
      await expect(
        orderService.createOrder({ ...baseOrderBody, ...payload }),
      ).rejects.toMatchObject({ statusCode: 400 });
    }
  });

  test("rejects map pins outside served zone and pins in a different served zone", async () => {
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        deliveryDistrict: "Ք․ Արթիկ",
        address: "Աբովյան փող․ 12, բն․ 5",
        location: {
          lat: 40.1772,
          lng: 44.5035,
          mapsUrl: "https://www.google.com/maps?q=40.1772,44.5035",
          resolvedAddress: "Երևան, Աբովյան փողոց, 10",
        },
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        deliveryDistrict: "Ք․ Արթիկ",
        address: "Աբովյան փող․ 12, բն․ 5",
        location: {
          lat: 40.61,
          lng: 43.99,
          mapsUrl: "https://www.google.com/maps?q=40.61,43.99",
          resolvedAddress: "Հառիճ, 1-ին փողոց, 4",
        },
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test("street-name guard allows Աբովյան փող․ 12 and Արթիկի փողոց 12 in Artik", async () => {
    setupOrderCreateMock(680, 10);
    const r1 = await orderService.createOrder({
      ...baseOrderBody,
      deliveryDistrict: "Ք․ Արթիկ",
      address: "Աբովյան փող․ 12, բն․ 5",
      items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
    });
    expect(r1.address).toBe("Աբովյան փող․ 12, բն․ 5");

    resetOrderMocks();
    mockContactModel.findOne.mockResolvedValue(SERVED_CONTACT);
    setupOrderCreateMock(680, 10);
    const r2 = await orderService.createOrder({
      ...baseOrderBody,
      deliveryDistrict: "Ք․ Արթիկ",
      address: "Արթիկի փողոց 12",
      items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
    });
    expect(r2.address).toBe("Արթիկի փողոց 12");
  });

  test("enforces exact 9,999 / 10,000 / 10,001 ֏ free delivery thresholds", async () => {
    const cases = [
      { subtotal: 9999, expectedFee: 800, expectedTotal: 10799 },
      { subtotal: 10000, expectedFee: 0, expectedTotal: 10000 },
      { subtotal: 10001, expectedFee: 0, expectedTotal: 10001 },
    ];
    for (const c of cases) {
      resetOrderMocks();
      mockContactModel.findOne.mockResolvedValue(SERVED_CONTACT);
      setupOrderCreateMock(c.subtotal, 5);
      const created = await orderService.createOrder({
        ...baseOrderBody,
        deliveryDistrict: "Ք․ Արթիկ",
        address: "Աբովյան փող․ 12",
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
      });
      expect(created.subtotal).toBe(c.subtotal);
      expect(created.deliveryFee).toBe(c.expectedFee);
      expect(created.total).toBe(c.expectedTotal);
    }
  });

  test("rejects stale expectedDeliveryFee with 409", async () => {
    setupOrderCreateMock(680, 10);
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        deliveryDistrict: "Ք․ Արթիկ",
        address: "Աբովյան փող․ 12",
        expectedDeliveryFee: 0,
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  test("idempotency replay succeeds when stored address is stripped and retry includes city prefix", async () => {
    const existing = {
      id: 91,
      orderNumber: "PM-9100",
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      customerName: baseOrderBody.customerName,
      phone: baseOrderBody.phone,
      deliveryDistrict: "Ք․ Արթիկ",
      address: "Աբովյան փող․ 12, բն․ 5",
      paymentMethod: "cash",
      items: [{ productId: 1, productSku: "pm-1", selectedPack: "1 հատ", quantity: 2 }],
    };
    mockOrderModel.findOne.mockResolvedValueOnce(existing);

    const replayed = await orderService.createOrder({
      ...baseOrderBody,
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      deliveryDistrict: "Ք․ Արթիկ",
      address: "Արթիկ, Աբովյան փող․ 12, բն․ 5",
    });
    expect(replayed).toBe(existing);
    expect(replayed.__idempotentReplay).toBe(true);
  });

  test("Telegram and WhatsApp notifications deduplicate city prefix and keep street/apt details", () => {
    const order = {
      orderNumber: "PM-928509",
      customerName: "QA Օգտատեր",
      phone: "091234567",
      deliveryDistrict: "Ք․ Արթիկ",
      address: "Արթիկ, Աբովյան փող․ 12, բն․ 5",
      paymentMethod: "cash",
      total: 1480,
      items: [],
    };
    const tg = formatOrderTelegramText(order, "https://example.com/admin/orders");
    const wa = formatOrderWhatsAppText(order, "https://example.com/admin/orders");
    expect(tg).toContain("Ք․ Արթիկ, Աբովյան փող․ 12, բն․ 5");
    expect(tg).not.toContain("Ք․ Արթիկ, Արթիկ");
    expect(wa).toContain("Ք․ Արթիկ, Աբովյան փող․ 12, բն․ 5");
    expect(wa).not.toContain("Ք․ Արթիկ, Արթիկ");
  });
});
