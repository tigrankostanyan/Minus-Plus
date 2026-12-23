"use strict";

const { resolveRegularPrice, resolveSellingPrice } = require("../src/utils/pricing");
const { getPackPrice, getPackStockUnits } = require("../src/utils/packPrice");

describe("unit: resolveRegularPrice", () => {
  const now = Date.parse("2026-06-01T12:00:00Z");

  test("expired discount returns to the old price", () => {
    expect(
      resolveRegularPrice({ price: 700, oldPrice: 1000, discountEndsAt: "2026-06-01T11:59:59Z" }, now),
    ).toEqual({ price: 1000, oldPrice: null, discountEndsAt: null });
  });
  test("discount ending exactly now is already expired", () => {
    expect(resolveRegularPrice({ price: 700, oldPrice: 1000, discountEndsAt: "2026-06-01T12:00:00Z" }, now).price).toBe(1000);
  });
  test("running discount keeps the lower price", () => {
    expect(resolveRegularPrice({ price: 700, oldPrice: 1000, discountEndsAt: "2026-06-02T00:00:00Z" }, now).price).toBe(700);
  });
  test("no discount fields", () => {
    expect(resolveRegularPrice({ price: 500 }, now)).toMatchObject({ price: 500, oldPrice: null });
  });
});

describe("unit: resolveSellingPrice with deals", () => {
  const now = Date.parse("2026-06-01T12:00:00Z");
  test("active cheaper deal wins, expired deal ignored", () => {
    const deals = [
      { isActive: true, price: 600, endsAt: "2026-06-01T11:00:00Z" },
      { isActive: true, price: 800, endsAt: null },
    ];
    expect(resolveSellingPrice({ price: 1000 }, deals, now).price).toBe(800);
  });
  test("deal more expensive than regular price is ignored", () => {
    expect(resolveSellingPrice({ price: 500 }, [{ isActive: true, price: 900 }], now).price).toBe(500);
  });
});

describe("unit: pack price and stock units", () => {
  test("base pack keeps base price and 1 stock unit per quantity", () => {
    expect(getPackPrice(1000, "1 հատ", ["1 հատ"], "1 հատ")).toBe(1000);
    expect(getPackStockUnits(3, "1 հատ", ["1 հատ"], "1 հատ")).toBe(3);
  });
});
