"use strict";

const {
  orderService,
  makeProduct,
  baseOrderBody,
  resetOrderMocks,
  mocks: { mockOrderModel, mockProductModel },
} = require("./helpers/orderTestHelpers");
const { validateProductVariants } = require("../src/utils/schemas/product");
const { resolveSellableUnit } = require("../src/utils/pricing");

beforeEach(resetOrderMocks);

const SIZE_VARIANTS = () => [
  { id: "v-1kg", label: "1 կգ", color: "#FFFFFF", stock: 5, sku: "pm-7527348-1", price: 850, unit: "1 կգ" },
  { id: "v-4kg", label: "4 կգ", color: "#FFFFFF", stock: 3, sku: "pm-7527348", price: 1250, oldPrice: 1500, unit: "4 կգ" },
];

function arrange(product) {
  mockOrderModel.findOne.mockResolvedValue(null);
  mockProductModel.findAll.mockResolvedValue([product]);
  mockOrderModel.create.mockImplementation(async (data) => ({ id: 1, ...data }));
}

function lastCreate() {
  return mockOrderModel.create.mock.calls[0][0];
}

describe("variant pricing in checkout", () => {
  test("a size variant is charged its own price, unit and SKU, not the main product's", async () => {
    const product = makeProduct({ price: 850, unit: "1 կգ", packOptions: ["1 կգ"], stock: 8, variants: SIZE_VARIANTS() });
    arrange(product);
    await orderService.createOrder({
      ...baseOrderBody,
      items: [{ productId: "pm-1", variantId: "v-4kg", selectedPack: "4 կգ", quantity: 1 }],
    });
    expect(lastCreate().subtotal).toBe(1250);
  });

  test("stale cart price for the variant yields a 409 with the product named", async () => {
    const product = makeProduct({ price: 850, unit: "1 կգ", packOptions: ["1 կգ"], variants: SIZE_VARIANTS() });
    arrange(product);
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        items: [{ productId: "pm-1", variantId: "v-4kg", selectedPack: "4 կգ", quantity: 1, expectedUnitPrice: 850 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  test("zero stock on a variant blocks only that variant", async () => {
    const variants = SIZE_VARIANTS();
    variants[1].stock = 0;
    const product = makeProduct({ price: 850, unit: "1 կգ", packOptions: ["1 կգ"], variants });
    arrange(product);
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        items: [{ productId: "pm-1", variantId: "v-4kg", selectedPack: "4 կգ", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  test("unknown or unpublished variant is rejected instead of falling back", async () => {
    const product = makeProduct({ variants: SIZE_VARIANTS() });
    arrange(product);
    await expect(
      orderService.createOrder({
        ...baseOrderBody,
        items: [{ productId: "pm-1", variantId: "v-gone", quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe("resolveSellableUnit inheritance rule", () => {
  const product = { sku: "p", price: 850, unit: "1 կգ", packOptions: ["1 կգ"] };
  test("variant without price and unit inherits the product", () => {
    expect(resolveSellableUnit(product, { id: "a" })).toMatchObject({ price: 850, unit: "1 կգ" });
  });
  test("variant with a different unit but no price is unpriced", () => {
    expect(resolveSellableUnit(product, { id: "a", unit: "4 կգ" }).price).toBe(0);
  });
  test("variant with its own price takes its own unit, old price and sku", () => {
    expect(resolveSellableUnit(product, { id: "a", price: 1250, oldPrice: 1500, unit: "4 կգ", sku: "s4" })).toMatchObject({
      price: 1250,
      oldPrice: 1500,
      unit: "4 կգ",
      sku: "s4",
      ownPrice: true,
    });
  });
});

describe("variant validation", () => {
  const ok = { label: "4 կգ", color: "#fff", stock: 0, price: 1250, unit: "4 կգ", sku: "A-1" };
  test("keeps zero stock and valid selling fields", () => {
    const [v] = validateProductVariants([ok]);
    expect(v).toMatchObject({ stock: 0, price: 1250, unit: "4 կգ", sku: "A-1" });
  });
  test("names the variant and the field for invalid price", () => {
    expect(() => validateProductVariants([{ ...ok, price: -5 }])).toThrow(/4 կգ.*price/);
  });
  test("rejects oldPrice not above price", () => {
    expect(() => validateProductVariants([{ ...ok, oldPrice: 1000 }])).toThrow(/oldPrice/);
  });
  test("rejects duplicate variant SKUs", () => {
    expect(() => validateProductVariants([ok, { ...ok, label: "5 կգ", color: "#fff" }])).toThrow(/sku/);
  });
});
