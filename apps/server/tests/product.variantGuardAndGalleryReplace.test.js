"use strict";

const mockDeleteImageFiles = jest.fn(() => true);
const mockFilesReplace = jest.fn();
const mockFilesAdd = jest.fn();

jest.mock("../src/services/file/fileStorage.service", () => ({
  deleteImageFiles: mockDeleteImageFiles,
}));

jest.mock("../src/controllers/File", () => {
  return jest.fn().mockImplementation((_model, file) => ({
    replace: (nameUsed, opts) => mockFilesReplace(file, nameUsed, opts),
    add: (nameUsed, opts) => mockFilesAdd(file, nameUsed, opts),
  }));
});

const mockFileDestroy = jest.fn(async () => 1);
jest.mock("../src/models", () => ({
  models: {
    Deal: { update: jest.fn(), findOne: jest.fn(), max: jest.fn(), create: jest.fn() },
    File: { destroy: mockFileDestroy },
  },
}));

const {
  prepareProductVariants,
  assertVariantSizePricing,
} = require("../src/services/product/variantArticles");
const {
  deleteRequestedProductFiles,
  attachUploadedProductFiles,
} = require("../src/services/product/attachments");

beforeEach(() => {
  jest.clearAllMocks();
});

describe("size/weight variant price & unit guard", () => {
  test("allows color and scent variants without own price or unit", () => {
    const variants = prepareProductVariants(
      [
        { id: "v-power", label: "Power (Ծովային)", color: "#0C5089", stock: 10 },
        { id: "v-lemon", label: "Lemon (Կիտրոն)", color: "#B29916", stock: 10 },
        { id: "v-men", label: "Men 3in1 Ակտիվ ածուխ", color: "#1C2438", stock: 5 },
      ],
      "հատ",
    );
    expect(variants).toHaveLength(3);
  });

  test("allows variants whose label measure matches the product base unit", () => {
    const variants = prepareProductVariants(
      [
        { id: "v-color", label: "Գունավոր հագուստի (3 լ)", color: "#2BA1AE", stock: 10 },
        { id: "v-black", label: "Սև հագուստի (3 լ)", color: "#1A1D20", stock: 10 },
      ],
      "3 լ",
    );
    expect(variants).toHaveLength(2);
  });

  test("rejects different weight/volume variants missing own price or unit with HTTP 400", () => {
    expect(() =>
      prepareProductVariants(
        [
          { id: "v-1kg", label: "1 կգ", color: "#0EA5E9", stock: 5 },
          { id: "v-4kg", label: "4 կգ", color: "#1D4ED8", stock: 5 },
        ],
        "1 կգ",
      ),
    ).toThrow(/4 կգ/);

    expect(() =>
      prepareProductVariants(
        [
          { id: "v-3kg", label: "3 կգ", color: "#1D6FA5", stock: 5 },
          { id: "v-450g", label: "450 գ", color: "#0B4F8C", stock: 5 },
        ],
        "3 կգ",
      ),
    ).toThrow(/450 գ/);

    expect(() =>
      assertVariantSizePricing(
        [{ id: "v-x", label: "Մեծ", color: "#000000", stock: 2, unit: "5 կգ" }],
        "1 կգ",
      ),
    ).toThrow(/Մեծ/);
  });

  test("accepts different weight/volume variants when both price and unit are set", () => {
    const variants = prepareProductVariants(
      [
        { id: "v-1kg", label: "1 կգ", color: "#0EA5E9", stock: 5 },
        { id: "v-4kg", label: "4 կգ", color: "#1D4ED8", stock: 5, price: 2900, unit: "4 կգ" },
      ],
      "1 կգ",
    );
    expect(variants[1]).toMatchObject({ price: 2900, unit: "4 կգ" });
  });
});

describe("atomic in-place gallery replacement and file deletion", () => {
  test("deleteRequestedProductFiles scopes destruction to the product with individualHooks", async () => {
    const tx = { id: "tx1" };
    await deleteRequestedProductFiles({ id: 77 }, JSON.stringify([12, 15, 12, "bad", -1]), tx);
    expect(mockFileDestroy).toHaveBeenCalledWith({
      where: { id: [12, 15], table_name: "products", row_id: 77 },
      individualHooks: true,
      transaction: tx,
    });
  });

  test("replaces middle gallery file in place preserving sort order, and appends new file after max sort", async () => {
    const createdFiles = [];
    const product = {
      id: 50,
      files: [
        { id: 10, name_used: "product_gallery", sort: 0 },
        { id: 20, name_used: "product_gallery", sort: 1 },
        { id: 30, name_used: "product_gallery", sort: 2 },
      ],
      reload: jest.fn(async () => product),
      createFile: jest.fn(async (data) => {
        createdFiles.push(data);
        product.files.push({ id: 100 + createdFiles.length, ...data });
      }),
    };

    mockFilesReplace.mockResolvedValueOnce({
      status: "success",
      replacedSort: 1,
      table: { table_name: "products", name: "hash-replaced", ext: "webp", name_used: "product_gallery" },
    });
    mockFilesAdd.mockResolvedValueOnce({
      status: "success",
      table: { table_name: "products", name: "hash-new", ext: "webp", name_used: "product_gallery" },
    });

    const tx = { id: "tx2" };
    await attachUploadedProductFiles(
      product,
      { product_gallery: [{ name: "mid.png" }, { name: "extra.png" }] },
      tx,
      { galleryReplaceIds: JSON.stringify([20, null]) },
    );

    expect(mockFilesReplace).toHaveBeenCalledWith(
      { name: "mid.png" },
      "product_gallery",
      { targetFileId: 20 },
    );
    expect(createdFiles[0]).toMatchObject({ name: "hash-replaced", sort: 1, row_id: 50 });
    expect(createdFiles[1]).toMatchObject({ name: "hash-new", sort: 3, row_id: 50 });
  });

  test("cleans up written disk files if a subsequent gallery upload fails", async () => {
    const product = {
      id: 51,
      files: [],
      reload: jest.fn(async () => product),
      createFile: jest.fn(async () => {}),
    };
    mockFilesAdd
      .mockResolvedValueOnce({
        status: "success",
        table: { table_name: "products", name: "written-hash", ext: "webp", name_used: "product_gallery" },
      })
      .mockResolvedValueOnce({
        status: "error",
        message: { format: "bad image" },
      });

    await expect(
      attachUploadedProductFiles(
        product,
        { product_gallery: [{ name: "ok.png" }, { name: "bad.png" }] },
        { id: "tx3" },
        { galleryReplaceIds: JSON.stringify([null, null]) },
      ),
    ).rejects.toThrow(/bad image/);

    expect(mockDeleteImageFiles).toHaveBeenCalledWith("products", {
      table_name: "products",
      name: "written-hash",
      ext: "webp",
    });
  });
});
