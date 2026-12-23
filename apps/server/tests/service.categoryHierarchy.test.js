"use strict";

jest.mock("../src/utils/cache", () => ({
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../src/utils/db", () => ({ con: { transaction: jest.fn() } }));
jest.mock("../src/repositories/categoryRepository");
jest.mock("../src/models", () => ({
  Sequelize: { Op: {} },
  models: {
    Subcategory: {},
    Product: {},
    File: {},
  },
}));

const categoryService = require("../src/services/category.service");

describe("categoryService.serializeCategory hierarchy metadata", () => {
  it("sets parentId: null on root category and parentId: cat.id on subcategories", () => {
    const serialized = categoryService.serializeCategory({
      id: 7,
      slug: "drinks",
      name: "Ըմպելիքներ",
      shortName: "Ըմպելիքներ",
      bgClass: "bg-sky-50",
      iconName: "Coffee",
      accentColor: "#0EA5E9",
      isActive: true,
      sortControl: 1,
      files: [],
      subcategories: [
        { id: 701, slug: "sodas", name: "Գազավորված ըմպելիքներ" },
        { id: 702, slug: "juices", name: "Հյութեր" },
      ],
      products: [
        { id: 1, subcategoryId: 701, isActive: true },
        { id: 2, subcategoryId: 701, isActive: false },
        { id: 3, subcategoryId: null, isActive: true },
      ],
    });

    expect(serialized.dbId).toBe(7);
    expect(serialized.parentId).toBeNull();
    expect(serialized.itemCount).toBe(3);
    expect(serialized.subcategories).toEqual([
      {
        dbId: 701,
        parentId: 7,
        slug: "sodas",
        name: "Գազավորված ըմպելիքներ",
        itemCount: 2,
        files: [],
      },
      {
        dbId: 702,
        parentId: 7,
        slug: "juices",
        name: "Հյութեր",
        itemCount: 0,
        files: [],
      },
    ]);
  });
});
