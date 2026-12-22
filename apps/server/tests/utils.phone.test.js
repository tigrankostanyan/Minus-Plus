"use strict";
const {
  normalizeArmenianPhone,
  isValidArmenianPhone,
} = require("../src/utils/phone");

describe("phone – normalizeArmenianPhone", () => {
  it("handles +374 prefix (11 digits)", () => {
    expect(normalizeArmenianPhone("+37491234567")).toBe("091234567");
  });

  it("handles 374 prefix (11 digits)", () => {
    expect(normalizeArmenianPhone("37491234567")).toBe("091234567");
  });

  it("handles 3740 prefix (12 digits)", () => {
    expect(normalizeArmenianPhone("374091234567")).toBe("091234567");
  });

  it("handles 8-digit short form", () => {
    expect(normalizeArmenianPhone("91234567")).toBe("091234567");
  });

  it("handles already-normalized 9-digit", () => {
    expect(normalizeArmenianPhone("091234567")).toBe("091234567");
  });

  it("strips spaces and dashes", () => {
    expect(normalizeArmenianPhone("+374 91 23-45-67")).toBe("091234567");
  });

  it("returns empty for empty input", () => {
    expect(normalizeArmenianPhone("")).toBe("");
    expect(normalizeArmenianPhone(null)).toBe("");
  });
});

describe("phone – isValidArmenianPhone", () => {
  it("accepts a valid normalized number", () => {
    expect(isValidArmenianPhone("091234567")).toBe(true);
  });

  it("accepts a valid +374 number", () => {
    expect(isValidArmenianPhone("+37491234567")).toBe(true);
  });

  it("rejects a too-short number", () => {
    expect(isValidArmenianPhone("12345", { allowEmpty: false })).toBe(false);
  });

  it("allows empty when allowEmpty is true (default)", () => {
    expect(isValidArmenianPhone("")).toBe(true);
  });

  it("rejects empty when allowEmpty is false", () => {
    expect(isValidArmenianPhone("", { allowEmpty: false })).toBe(false);
  });
});
