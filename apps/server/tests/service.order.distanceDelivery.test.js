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
  haversineKm,
  roundDistanceKm,
  ROAD_DISTANCE_FALLBACK_FACTOR,
  calculateDistanceDeliveryFee,
} = require("../src/services/order/deliveryDistance");

const STORE_CONTACT = {
  freeDeliveryThreshold: 10000,
  deliveryFee: 800,
  deliveryFeePerKm: 100,
  storeLat: 40.6175,
  storeLng: 43.965,
  defaultDeliveryDistrict: "Ք․ Արթիկ",
  deliveryDistricts: ["Ք․ Արթիկ"],
};

// Choose a destination north of the store so Haversine * 1.25 rounds to 10.0 km
const TARGET_DIRECT_KM = 10 / ROAD_DISTANCE_FALLBACK_FACTOR;
const DEST_10KM = {
  lat: Number((STORE_CONTACT.storeLat + TARGET_DIRECT_KM / 111.1949266).toFixed(6)),
  lng: STORE_CONTACT.storeLng,
  mapsUrl: "https://www.google.com/maps?q=40.6894,43.965",
  resolvedAddress: "Արթիկ, Թեստային փող. 10",
};

beforeEach(() => {
  resetOrderMocks();
  mockContactModel.findOne.mockResolvedValue(STORE_CONTACT);
});

function setupOrderCreateMock(price = 2000, stock = 20) {
  const p = makeProduct({ id: 1, sku: "pm-1", name: "Egoo", price, stock });
  mockOrderModel.findOne.mockResolvedValue(null);
  mockProductModel.findAll.mockResolvedValueOnce([p]).mockResolvedValueOnce([p]);
  mockOrderModel.create.mockImplementation(async (data) => ({ id: 301, ...data }));
  mockRepo.findById.mockImplementation(async () => {
    const data = mockOrderModel.create.mock.calls[0][0];
    return { id: 301, ...data };
  });
  return p;
}

describe("Distance-based delivery pricing (km * rate)", () => {
  test("computes 10 km * 100 AMD = 1000 AMD and persists deliveryDistanceKm", async () => {
    const expectedDirect = haversineKm(
      STORE_CONTACT.storeLat,
      STORE_CONTACT.storeLng,
      DEST_10KM.lat,
      DEST_10KM.lng,
    );
    const expectedKm = roundDistanceKm(expectedDirect * ROAD_DISTANCE_FALLBACK_FACTOR);
    expect(expectedKm).toBe(10);

    setupOrderCreateMock(2000, 10);
    const created = await orderService.createOrder({
      ...baseOrderBody,
      location: DEST_10KM,
      expectedDeliveryFee: 1000,
      items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
    });

    expect(created.deliveryDistanceKm).toBe(10);
    expect(created.deliveryFee).toBe(1000);
    expect(created.total).toBe(3000);
  });

  test("applies free delivery threshold while still recording deliveryDistanceKm", async () => {
    setupOrderCreateMock(6000, 10);
    const created = await orderService.createOrder({
      ...baseOrderBody,
      location: DEST_10KM,
      expectedDeliveryFee: 0,
      items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 2 }],
    });

    expect(created.deliveryDistanceKm).toBe(10);
    expect(created.deliveryFee).toBe(0);
    expect(created.total).toBe(12000);
  });

  test("rejects order with 400 when map location is missing in distance mode", async () => {
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        location: undefined,
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test("rejects order with 400 when destination exceeds 300 km", async () => {
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        location: { lat: 44.5, lng: 43.965, mapsUrl: "https://www.google.com/maps?q=44.5,43.965" },
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test("rejects order with 409 when expectedDeliveryFee is spoofed", async () => {
    setupOrderCreateMock(2000, 10);
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        location: DEST_10KM,
        expectedDeliveryFee: 100,
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  test("getDeliveryQuote returns accurate distance, fee, rawDeliveryFee, and isFree", async () => {
    const paid = await orderService.getDeliveryQuote({
      lat: DEST_10KM.lat,
      lng: DEST_10KM.lng,
      subtotal: 2500,
    });
    expect(paid.distanceKm).toBe(10);
    expect(paid.feePerKm).toBe(100);
    expect(paid.deliveryFee).toBe(1000);
    expect(paid.rawDeliveryFee).toBe(1000);
    expect(paid.isFree).toBe(false);

    const free = await orderService.getDeliveryQuote({
      lat: DEST_10KM.lat,
      lng: DEST_10KM.lng,
      subtotal: 12000,
    });
    expect(free.deliveryFee).toBe(0);
    expect(free.rawDeliveryFee).toBe(1000);
    expect(free.isFree).toBe(true);
  });

  test("calculateDistanceDeliveryFee handles 0 km and freeThreshold = 0", () => {
    expect(
      calculateDistanceDeliveryFee({ subtotal: 2000, distanceKm: 0, feePerKm: 100, freeThreshold: 10000 }),
    ).toBe(0);
    expect(
      calculateDistanceDeliveryFee({ subtotal: 50000, distanceKm: 10, feePerKm: 150, freeThreshold: 0 }),
    ).toBe(1500);
  });
});
