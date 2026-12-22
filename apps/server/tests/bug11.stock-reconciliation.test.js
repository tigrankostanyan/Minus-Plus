"use strict";
const { classifyLegacyOrderItemStockUnits } = require("../src/utils/packPrice");

const item = (o = {}) => ({
  quantity: 2,
  selectedPack: "500 գ",
  unitPrice: 500,
  createdAt: "2026-01-10T00:00:00Z",
  ...o,
});
const product = (o = {}) => ({
  unit: "1 կգ",
  price: 1000,
  packOptions: ["1 կգ", "500 գ"],
  updatedAt: "2026-01-01T00:00:00Z",
  ...o,
});

describe("BUG-11 classifyLegacyOrderItemStockUnits", () => {
  test("product untouched since order → verified", () => {
    expect(classifyLegacyOrderItemStockUnits(item(), product())).toMatchObject({
      status: "verified",
      reason: "product_unchanged_since_order",
    });
  });
  test("product edited later with matching price is NOT verified (500 g/500 -> 1 kg/1000 case)", () => {
    const r = classifyLegacyOrderItemStockUnits(
      item({ selectedPack: "1 կգ", unitPrice: 1000, quantity: 2 }),
      product({ updatedAt: "2026-06-01T00:00:00Z" }),
    );
    expect(r.status).toBe("needs_review");
    expect(r.reason).toBe("product_changed_after_order_no_history");
  });
  test("selected pack removed after order → needs_review", () => {
    const r = classifyLegacyOrderItemStockUnits(
      item(),
      product({ packOptions: ["1 կգ"], updatedAt: "2026-06-01T00:00:00Z" }),
    );
    expect(r.status).toBe("needs_review");
    expect(r.reason).toBe("selected_pack_not_in_current_options");
  });
  test("deleted product → needs_review", () => {
    expect(classifyLegacyOrderItemStockUnits(item(), null).status).toBe("needs_review");
  });
});
