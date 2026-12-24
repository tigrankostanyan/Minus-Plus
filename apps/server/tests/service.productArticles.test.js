"use strict";

const mockRows = new Map();
const mockTransaction = { commit: jest.fn(async () => {}) };
const mockRepo = {
  create: jest.fn(async (payload) => {
    const row = { ...payload, id: mockRows.size + 1 };
    mockRows.set(row.id, row);
    return row;
  }),
  update: jest.fn(async (row, changes) => Object.assign(row, changes)),
  findById: jest.fn(async (id) => mockRows.get(Number(id))),
  findByIdForUpdate: jest.fn(async (id) => mockRows.get(Number(id))),
  findByIdentifier: jest.fn(async (id) => mockRows.get(Number(id))),
  findMaxSortControl: jest.fn(async () => 0),
};

jest.mock("../src/repositories/productRepository", () => mockRepo);
jest.mock("../src/utils/transaction", () => ({
  runInTransaction: jest.fn(async (work) => work(mockTransaction)),
}));
jest.mock("../src/models", () => ({ models: { File: {} } }));
jest.mock("../src/services/product/cache", () => ({
  invalidateProductCaches: jest.fn(async () => {}),
}));
jest.mock("../src/services/product/categoryLookup", () => ({
  resolveCategoryAndSubcategory: jest.fn(async () => ({ categoryId: 1, subcategoryId: null })),
}));
jest.mock("../src/services/product/attachments", () => ({
  deleteRequestedProductFiles: jest.fn(async () => {}),
  attachUploadedProductFiles: jest.fn(async () => {}),
  syncProductDeal: jest.fn(async () => {}),
}));

const { create, update } = require("../src/services/product/write");
const { assignVariantArticles } = require("../src/services/product/variantArticles");

const small = { id: "v-1kg", label: "1 կգ", color: "#FFFFFF", price: 900, unit: "1 կգ" };
const large = { id: "v-3kg", label: "3 կգ", color: "#0000FF", price: 2700, unit: "3 կգ" };

function createProduct(sku, variants) {
  return create({ sku, slug: sku, name: "Փորձնական", unit: "1 կգ", price: 900, variants });
}

beforeEach(() => {
  mockRows.clear();
  jest.clearAllMocks();
});

test("create saves short distinct articles for blank variant SKUs and preserves an explicit SKU", async () => {
  const a = await createProduct("pm-test-1", [
    { ...small, sku: "   " },
    { ...large, sku: "VENDOR-3KG" },
    { ...large, id: "v-4kg", label: "4 կգ", unit: "4 կգ" },
  ]);
  const b = await createProduct("pm-test-2", [small]);
  expect(a.variants[0].sku).toMatch(/^V1-[A-Z0-9]{5}$/);
  expect(a.variants[1].sku).toBe("VENDOR-3KG");
  expect(a.variants[2].sku).toMatch(/^V1-[A-Z0-9]{5}$/);
  expect(b.variants[0].sku).toMatch(/^V2-[A-Z0-9]{5}$/);
  expect(new Set([...a.variants, ...b.variants].map((variant) => variant.sku)).size).toBe(4);
  expect(mockRows.get(1).variants[0].sku).toBe(a.variants[0].sku);
});

test("existing articles survive omission, price changes, reordering and repeated saves", async () => {
  const first = await createProduct("pm-test-1", [small, { ...large, sku: "VENDOR-3KG" }]);
  const editedVariants = [
    { ...large, price: 2800 },
    { ...small, label: "Մեկ կիլոգրամ" },
  ];
  for (let i = 0; i < 2; i++) {
    const edited = await update(1, { variants: editedVariants });
    expect(edited.variants.map((variant) => variant.sku)).toEqual([
      "VENDOR-3KG",
      first.variants[0].sku,
    ]);
    expect(edited.variants[0].price).toBe(2800);
  }
  expect(mockRepo.findByIdForUpdate).toHaveBeenCalledWith(1, mockTransaction);
});

test("saving a legacy variant without an article generates and persists one", async () => {
  mockRows.set(17, { id: 17, sku: "pm-legacy", variants: [small] });
  const edited = await update(17, { variants: [small] });
  expect(edited.variants[0].sku).toMatch(/^VH-[A-Z0-9]{5}$/);
  expect(mockRows.get(17).variants[0].sku).toBe(edited.variants[0].sku);
});

test("generated codes skip reserved codes and preserved explicit codes cannot be duplicated", () => {
  const product = { id: 1, sku: "pm-other" };
  const originalCode = assignVariantArticles(product, [small])[0].sku;
  const [generated, explicit] = assignVariantArticles(product, [
    small,
    { ...large, sku: originalCode.toLowerCase() },
  ]);
  expect(generated.sku.toLowerCase()).not.toBe(explicit.sku.toLowerCase());

  expect(() =>
    assignVariantArticles({ ...product, variants: [{ ...small, sku: originalCode }] }, [
      small,
      { ...large, sku: originalCode.toLowerCase() },
    ]),
  ).toThrow(/կրկնվում է/);
});
