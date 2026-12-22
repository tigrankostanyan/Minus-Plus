"use strict";

const {
  parsePackMeasure,
  arePacksCompatible,
  filterCompatiblePackOptions,
  getPackPrice,
  getPackStockUnits,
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
});
