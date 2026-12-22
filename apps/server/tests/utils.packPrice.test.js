"use strict";

const {
  parsePackMeasure,
  arePacksCompatible,
  filterCompatiblePackOptions,
  getPackPrice,
  getPackStockUnits,
  getPackMultiplier,
  computeLegacyOrderItemStockUnits,
} = require("../src/utils/packPrice");

describe("packPrice utilities", () => {
  test("parses mass, volume, count, multipack, and household Armenian units", () => {
    expect(parsePackMeasure("2 լ")).toEqual({ value: 2000, unitGroup: "vol" });
    expect(parsePackMeasure("30 գ")).toEqual({ value: 30, unitGroup: "mass" });
    expect(parsePackMeasure("6×500 մլ")).toEqual({ value: 3000, unitGroup: "vol" });
    expect(parsePackMeasure("30 հատ")).toEqual({ value: 30, unitGroup: "count" });
    expect(parsePackMeasure("4 գլան")).toEqual({ value: 4, unitGroup: "roll" });
    expect(parsePackMeasure("10 մ")).toEqual({ value: 10, unitGroup: "length" });
  });

  test("checks unit compatibility accurately", () => {
    expect(arePacksCompatible("2 լ", "500 մլ")).toBe(true);
    expect(arePacksCompatible("2 լ", "30 գ")).toBe(false);
    expect(arePacksCompatible("30 հատ", "10 հատ")).toBe(true);
    expect(arePacksCompatible("30 հատ", "500 մլ")).toBe(false);
    expect(arePacksCompatible("500 մլ", "6×500 մլ")).toBe(true);
    expect(arePacksCompatible("10 մ", "500 մլ")).toBe(false);
  });

  test("filters incompatible pack options and preserves base unit", () => {
    expect(filterCompatiblePackOptions("2 լ", ["2 լ", "30 գ", "500 մլ"])).toEqual([
      "2 լ",
      "500 մլ",
    ]);
    expect(filterCompatiblePackOptions("30 հատ", ["30 հատ", "500 մլ", "10 հատ"])).toEqual([
      "30 հատ",
      "10 հատ",
    ]);
    expect(filterCompatiblePackOptions("1 լ", ["30 գ", "50 գ"])).toEqual(["1 լ"]);
  });

  test("scales pack price and stock units for compatible packs and keeps base price on mismatch", () => {
    expect(getPackPrice(2000, "2 լ", ["500 մլ", "1 լ", "2 լ"], "500 մլ")).toBe(500);
    expect(getPackPrice(1908, "2 լ", ["2 լ", "30 գ"], "30 գ")).toBe(1908);
    expect(getPackStockUnits(2, "500 մլ", ["500 մլ", "6×500 մլ"], "6×500 մլ")).toBe(12);
    expect(getPackStockUnits(1, "30 հատ", ["10 հատ", "30 հատ"], "10 հատ")).toBe(1);
  });

  test("BUG-11: anchors multiplier to baseUnit even when removed or reordered from packOptions", () => {
    // Base unit 500 գ removed from packOptions; ratio for 1 կգ must stay 2, NOT 1
    expect(getPackMultiplier("500 գ", ["1 կգ", "2 կգ"], "1 կգ")).toBe(2);
    expect(getPackStockUnits(3, "500 գ", ["1 կգ", "2 կգ"], "1 կգ")).toBe(6);

    // Unparseable baseUnit falls back to getDefaultPack
    expect(getPackMultiplier("փաթեթ", ["500 գ", "1 կգ"], "1 կգ")).toBe(2);
  });

  test("BUG-11: computeLegacyOrderItemStockUnits handles stored, missing, JSON packOptions, and deleted products", () => {
    // Stored stockUnits wins even when product changed completely
    expect(
      computeLegacyOrderItemStockUnits(
        { quantity: 2, selectedPack: "1 կգ", stockUnits: 4 },
        { unit: "1 կգ", packOptions: ["1 կգ"] },
      ),
    ).toBe(4);

    // Legacy null stockUnits computes from current product unit & compatible packs (including JSON string)
    expect(
      computeLegacyOrderItemStockUnits(
        { quantity: 2, selectedPack: "1 կգ", stockUnits: null },
        { unit: "500 գ", packOptions: JSON.stringify(["500 գ", "1 կգ", "500 մլ"]) },
      ),
    ).toBe(4);

    // Deleted product (null) falls back safely to positive rounded quantity
    expect(
      computeLegacyOrderItemStockUnits(
        { quantity: 3, selectedPack: "1 կգ", stockUnits: null },
        null,
      ),
    ).toBe(3);

    // Non-positive or invalid quantity yields 0
    expect(
      computeLegacyOrderItemStockUnits({ quantity: 0, stockUnits: null }, { unit: "1 հատ" }),
    ).toBe(0);
  });
});
