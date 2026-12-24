"use strict";

const mockRows = [];
let nextId = 1;

const mockRepo = {
  findAll: jest.fn(async () => [...mockRows]),
  create: jest.fn(async (payload) => {
    const row = { id: nextId++, ...payload };
    mockRows.push(row);
    return row;
  }),
  bulkCreate: jest.fn(async (items) => {
    const created = items.map((payload) => {
      const row = { id: nextId++, ...payload };
      mockRows.push(row);
      return row;
    });
    return created;
  }),
  update: jest.fn(async (id, payload) => {
    const idx = mockRows.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    mockRows[idx] = { ...mockRows[idx], ...payload };
    return mockRows[idx];
  }),
  destroy: jest.fn(async (id) => {
    const idx = mockRows.findIndex((r) => r.id === id);
    if (idx === -1) return 0;
    mockRows.splice(idx, 1);
    return 1;
  }),
  findCategories: jest.fn(async () => []),
  replaceCategories: jest.fn(async () => true),
};

const mockCache = {
  get: jest.fn(async () => null),
  set: jest.fn(async () => {}),
  del: jest.fn(async () => {}),
};

const mockContactFindOne = jest.fn(async () => null);

jest.mock("../src/repositories/faqRepository", () => mockRepo);
jest.mock("../src/utils/cache", () => mockCache);
jest.mock("../src/models", () => ({
  models: {
    Contact: {
      findOne: (...args) => mockContactFindOne(...args),
    },
  },
}));

const faqService = require("../src/services/faq.service");

beforeEach(() => {
  mockRows.length = 0;
  nextId = 1;
  jest.clearAllMocks();
  mockCache.get.mockResolvedValue(null);
  mockContactFindOne.mockResolvedValue(null);
  faqService.__resetSeedStateForTests();
});

describe("faq.service", () => {
  test("seeds 5 default delivery FAQs using Contact settings on first empty getAll and caches result", async () => {
    mockContactFindOne.mockResolvedValueOnce({
      get: () => ({
        phone: "+37499112233",
        deliveryFeePerKm: 120,
        maxDeliveryDistanceKm: 250,
        freeDeliveryThreshold: 12000,
        freeDeliveryMaxKm: 5,
        workingHours: { daily: "10:00-22:00", deliveryDuration: "30-45 րոպե" },
      }),
    });

    const res = await faqService.getAll();

    expect(res.fromCache).toBe(false);
    expect(res.faqs).toHaveLength(5);
    expect(mockRepo.bulkCreate).toHaveBeenCalledTimes(1);
    expect(res.faqs.every((f) => f.category === "Առաքում")).toBe(true);
    expect(res.faqs[0].answer).toContain("10:00-22:00");
    expect(res.faqs[0].answer).toContain("30-45 րոպե");
    expect(res.faqs[1].answer).toContain("120 ֏/կմ");
    expect(res.faqs[1].answer).toContain("250 կմ");
    expect(res.faqs[1].answer).toContain("12,000 ֏");
    expect(res.faqs[1].answer).toContain("5 կմ");
    expect(res.faqs[4].answer).toContain("+37499112233");
    expect(mockCache.set).toHaveBeenCalledWith("faqs:all", res.faqs, 120);
  });

  test("buildDefaultDeliveryFaqs states per-km pricing when freeDeliveryThreshold is 0", () => {
    const faqs = faqService.buildDefaultDeliveryFaqs({
      deliveryFeePerKm: 100,
      maxDeliveryDistanceKm: 300,
      freeDeliveryThreshold: 0,
      freeDeliveryMaxKm: null,
    });
    expect(faqs[1].answer).toContain("100 ֏/կմ");
    expect(faqs[1].answer).toContain("300 կմ");
    expect(faqs[1].answer).toContain("Անվճար առաքման շեմ չի գործում");
    expect(faqs[1].answer).not.toContain("լիովին անվճար");
  });

  test("does not re-seed after admin removes all FAQs", async () => {
    const first = await faqService.getAll();
    expect(first.faqs).toHaveLength(5);

    for (const faq of [...first.faqs]) {
      await faqService.remove(faq.id);
    }
    expect(mockRows).toHaveLength(0);
    mockRepo.bulkCreate.mockClear();

    const afterDelete = await faqService.getAll();
    expect(afterDelete.faqs).toEqual([]);
    expect(mockRepo.bulkCreate).not.toHaveBeenCalled();
  });

  test("validates required fields, length limits, and positive integer IDs", async () => {
    await expect(faqService.create({ question: "  ", answer: "ok" })).rejects.toMatchObject({
      statusCode: 400,
    });
    await expect(faqService.create({ question: "ok", answer: "" })).rejects.toMatchObject({
      statusCode: 400,
    });
    await expect(
      faqService.create({ question: "q".repeat(501), answer: "ok" }),
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      faqService.create({ question: "ok", answer: "a".repeat(5001) }),
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      faqService.create({ question: "ok", answer: "ok", category: "c".repeat(101) }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(faqService.update("abc", { question: "x" })).rejects.toMatchObject({
      statusCode: 400,
    });
    await expect(faqService.update(0, { question: "x" })).rejects.toMatchObject({
      statusCode: 400,
    });
    await expect(faqService.remove(-1)).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  test("create, update, and remove invalidate cache and persist changes", async () => {
    const created = await faqService.create({
      question: "Նոր հարց",
      answer: "Նոր պատասխան",
    });
    expect(created.category).toBe("Առաքում");
    expect(mockCache.del).toHaveBeenCalledWith("faqs:all");

    mockCache.del.mockClear();
    const updated = await faqService.update(created.id, {
      question: "Թարմացված հարց",
      answer: "Թարմացված պատասխան",
    });
    expect(updated.question).toBe("Թարմացված հարց");
    expect(mockCache.del).toHaveBeenCalledWith("faqs:all");

    mockCache.del.mockClear();
    await faqService.remove(created.id);
    expect(mockCache.del).toHaveBeenCalledWith("faqs:all");

    await expect(faqService.update(created.id, { question: "x" })).rejects.toMatchObject({
      statusCode: 404,
    });
    await expect(faqService.remove(created.id)).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
