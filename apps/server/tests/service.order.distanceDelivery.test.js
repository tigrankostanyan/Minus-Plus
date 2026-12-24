"use strict";

const {
  orderService,
  makeProduct,
  baseOrderBody,
  resetOrderMocks,
  mocks: {
    mockCacheSet,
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
  ESTIMATE_CACHE_TTL_SECONDS,
  ROUTE_CACHE_TTL_SECONDS,
  isFreeDeliveryEligible,
  calculateDeliveryDistanceKm,
  calculateDistanceDeliveryFee,
} = require("../src/services/order/deliveryDistance");

const STORE_CONTACT = {
  freeDeliveryThreshold: 0,
  freeDeliveryMaxKm: null,
  maxDeliveryDistanceKm: 300,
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

describe("Distance-based delivery pricing (PM-09, PM-10, PM-11)", () => {
  test("computes 10 km * 100 AMD = 1000 AMD and persists deliveryDistanceKm, deliveryFeePerKm, source", async () => {
    const expectedDirect = haversineKm(
      STORE_CONTACT.storeLat,
      STORE_CONTACT.storeLng,
      DEST_10KM.lat,
      DEST_10KM.lng,
    );
    expect(roundDistanceKm(expectedDirect * ROAD_DISTANCE_FALLBACK_FACTOR)).toBe(10);

    setupOrderCreateMock(2000, 10);
    const created = await orderService.createOrder({
      ...baseOrderBody,
      location: DEST_10KM,
      expectedDeliveryFee: 1000,
      expectedDeliveryDistanceKm: 10,
      items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
    });

    expect(created.deliveryDistanceKm).toBe(10);
    expect(created.deliveryFeePerKm).toBe(100);
    expect(created.deliveryDistanceSource).toBe("estimate");
    expect(created.deliveryFee).toBe(1000);
    expect(created.total).toBe(3000);
  });

  test("PM-11: freeDeliveryThreshold=0 charges full distance fee even for 10,200+ subtotal", async () => {
    setupOrderCreateMock(10200, 10);
    const created = await orderService.createOrder({
      ...baseOrderBody,
      location: DEST_10KM,
      expectedDeliveryFee: 1000,
      items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
    });
    expect(created.deliveryFee).toBe(1000);
    expect(created.total).toBe(11200);
    expect(isFreeDeliveryEligible({ subtotal: 10200, distanceKm: 105.6, freeThreshold: 0, freeMaxKm: null })).toBe(false);
  });

  test("PM-11: freeDeliveryThreshold + freeDeliveryMaxKm caps free delivery radius", async () => {
    mockContactModel.findOne.mockResolvedValue({
      ...STORE_CONTACT,
      freeDeliveryThreshold: 10000,
      freeDeliveryMaxKm: 5,
    });
    expect(isFreeDeliveryEligible({ subtotal: 10200, distanceKm: 5, freeThreshold: 10000, freeMaxKm: 5 })).toBe(true);
    expect(isFreeDeliveryEligible({ subtotal: 10200, distanceKm: 5.1, freeThreshold: 10000, freeMaxKm: 5 })).toBe(false);
    expect(isFreeDeliveryEligible({ subtotal: 10200, distanceKm: 105.6, freeThreshold: 10000, freeMaxKm: 5 })).toBe(false);

    const quote = await orderService.getDeliveryQuote({
      lat: DEST_10KM.lat,
      lng: DEST_10KM.lng,
      subtotal: 12000,
    });
    expect(quote.distanceKm).toBe(10);
    expect(quote.isFree).toBe(false);
    expect(quote.deliveryFee).toBe(1000);
    expect(quote.freeDeliveryMaxKm).toBe(5);
  });

  test("rejects missing map location and out-of-range destinations (direct, OSRM road, estimate)", async () => {
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        location: undefined,
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        location: { lat: 44.5, lng: 43.965, mapsUrl: "https://www.google.com/maps?q=44.5,43.965" },
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Estimate exceeds custom maxDeliveryDistanceKm (10 km > 9 km)
    await expect(
      calculateDeliveryDistanceKm({
        storeLat: STORE_CONTACT.storeLat,
        storeLng: STORE_CONTACT.storeLng,
        destLat: DEST_10KM.lat,
        destLng: DEST_10KM.lng,
        maxDistanceKm: 9,
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    // OSRM road distance exceeds maxDeliveryDistanceKm -> must throw 400, NOT fall back to estimate
    const prevEnv = process.env.NODE_ENV;
    const prevFetch = global.fetch;
    try {
      process.env.NODE_ENV = "production";
      global.fetch = jest.fn(async () => ({
        ok: true,
        json: async () => ({ routes: [{ distance: 350000 }] }),
      }));
      await expect(
        calculateDeliveryDistanceKm({
          storeLat: STORE_CONTACT.storeLat,
          storeLng: STORE_CONTACT.storeLng,
          destLat: DEST_10KM.lat,
          destLng: DEST_10KM.lng,
          maxDistanceKm: 300,
        }),
      ).rejects.toMatchObject({ statusCode: 400 });

      global.fetch = jest.fn(async () => ({
        ok: true,
        json: async () => ({ routes: [{ distance: 12450 }] }),
      }));
      const road = await calculateDeliveryDistanceKm({
        storeLat: STORE_CONTACT.storeLat,
        storeLng: STORE_CONTACT.storeLng,
        destLat: DEST_10KM.lat,
        destLng: DEST_10KM.lng,
        maxDistanceKm: 300,
      });
      expect(road).toEqual({ distanceKm: 12.5, source: "road" });
      expect(mockCacheSet).toHaveBeenCalledWith(expect.any(String), road, ROUTE_CACHE_TTL_SECONDS);
    } finally {
      process.env.NODE_ENV = prevEnv;
      global.fetch = prevFetch;
    }
  });

  test("caches fallback estimate with short TTL", async () => {
    const res = await calculateDeliveryDistanceKm({
      storeLat: STORE_CONTACT.storeLat,
      storeLng: STORE_CONTACT.storeLng,
      destLat: DEST_10KM.lat,
      destLng: DEST_10KM.lng,
      maxDistanceKm: 300,
    });
    expect(res.source).toBe("estimate");
    expect(mockCacheSet).toHaveBeenCalledWith(expect.any(String), res, ESTIMATE_CACHE_TTL_SECONDS);
  });

  test("rejects order with 409 when expectedDeliveryFee or expectedDeliveryDistanceKm mismatches", async () => {
    setupOrderCreateMock(2000, 10);
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        location: DEST_10KM,
        expectedDeliveryFee: 100,
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });

    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        location: DEST_10KM,
        expectedDeliveryDistanceKm: 8.4,
        items: [{ productId: "pm-1", selectedPack: "1 հատ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  test("calculateDistanceDeliveryFee handles 0 km, threshold=0, and freeMaxKm", () => {
    expect(
      calculateDistanceDeliveryFee({ subtotal: 2000, distanceKm: 0, feePerKm: 100, freeThreshold: 10000 }),
    ).toBe(0);
    expect(
      calculateDistanceDeliveryFee({ subtotal: 50000, distanceKm: 10, feePerKm: 150, freeThreshold: 0 }),
    ).toBe(1500);
    expect(
      calculateDistanceDeliveryFee({
        subtotal: 12000,
        distanceKm: 105.6,
        feePerKm: 100,
        freeThreshold: 10000,
        freeMaxKm: 5,
      }),
    ).toBe(10560);
  });
});
