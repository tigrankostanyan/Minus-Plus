"use strict";

const {
  orderService,
  resetOrderMocks,
  mocks: { mockRepo },
} = require("./helpers/orderTestHelpers");
const pii = require("../src/lib/piiCrypto");

beforeEach(resetOrderMocks);

describe("orderService.listOrders (encrypted PII search)", () => {
  test("BUG-09: listOrders searches encrypted address and partial phone when PII encryption is enabled", async () => {
    const prevKey = process.env.PII_ENCRYPTION_KEY;
    process.env.PII_ENCRYPTION_KEY = "a".repeat(64);
    try {
      const candidateRows = [
        {
          id: 101,
          orderNumber: "PM-1001",
          customerName: "Արամ",
          phone: "091234567",
          address: "Աբովյան փողոց 15",
          deliveryDistrict: "Ք․ Արթիկ",
          locationResolvedAddress: null,
        },
        {
          id: 102,
          orderNumber: "PM-1002",
          customerName: "Անի",
          phone: "094888777",
          address: "Շիրակի 22",
          deliveryDistrict: "Հառիճ",
          locationResolvedAddress: null,
        },
      ];
      mockRepo.fetchOrderSearchChunk.mockResolvedValueOnce(candidateRows);
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({
        ids: [101, 102],
        overflow: false,
      });
      mockRepo.findAndCountAll.mockResolvedValueOnce({
        count: 1,
        rows: [candidateRows[0]],
      });

      const byAddr = await orderService.listOrders({ q: "Աբովյան", page: 1, limit: 20 });
      expect(byAddr.total).toBe(1);
      expect(byAddr.orders).toHaveLength(1);
      expect(byAddr.orders[0].id).toBe(101);
      expect(mockRepo.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: [101] } }),
      );

      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({
        ids: [102],
        overflow: false,
      });
      mockRepo.fetchOrderSearchChunk.mockResolvedValueOnce([candidateRows[1]]);
      mockRepo.findAndCountAll.mockResolvedValueOnce({
        count: 1,
        rows: [candidateRows[1]],
      });

      const byPartialPhone = await orderService.listOrders({ q: "8887", page: 1, limit: 20 });
      expect(byPartialPhone.total).toBe(1);
      expect(byPartialPhone.orders[0].id).toBe(102);
    } finally {
      if (prevKey === undefined) delete process.env.PII_ENCRYPTION_KEY;
      else process.env.PII_ENCRYPTION_KEY = prevKey;
    }
  });

  test("BUG-13: Tier 1 pagination, unindexed merging, lazy decryption, and Tier 2 bounded chunk streaming", async () => {
    const prevKey = process.env.PII_ENCRYPTION_KEY;
    process.env.PII_ENCRYPTION_KEY = "b".repeat(64);
    try {
      const makeEncryptedRow = (id, overrides = {}) => ({
        id,
        orderNumber: `PM-${1000 + id}`,
        customerName: "Արամ",
        phone: pii.encryptPii("091234567"),
        address: pii.encryptPii("Աբովյան 10"),
        deliveryDistrict: "Ք․ Արթիկ",
        locationResolvedAddress: null,
        createdAt: new Date(Date.UTC(2026, 11, 22, 12, 0, id)),
        ...overrides,
      });

      const indexedRows = [
        makeEncryptedRow(5, { address: pii.encryptPii("Գարեգին Նժդեհ 5") }),
        makeEncryptedRow(3, { address: pii.encryptPii("Գարեգին Նժդեհ 3") }),
      ];
      const unindexedRow = makeEncryptedRow(4, { address: pii.encryptPii("Գարեգին Նժդեհ 4") });
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [5, 3], overflow: false });
      mockRepo.hasUnindexedOrders.mockResolvedValueOnce(true);
      mockRepo.fetchOrderSearchChunk
        .mockResolvedValueOnce([unindexedRow])
        .mockResolvedValueOnce([indexedRows[0], unindexedRow, indexedRows[1]]);
      mockRepo.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [unindexedRow] });

      const page2 = await orderService.listOrders({ q: "Նժդեհ", page: 2, limit: 1 });
      expect(page2.total).toBe(3);
      expect(page2.orders).toHaveLength(1);
      expect(page2.orders[0].id).toBe(4);
      expect(mockRepo.findAndCountAll).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: [4] }, limit: 1, offset: 0 }),
      );

      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [5, 3], overflow: false });
      mockRepo.hasUnindexedOrders.mockResolvedValueOnce(false);
      mockRepo.fetchOrderSearchChunk.mockResolvedValueOnce(indexedRows);
      const page99 = await orderService.listOrders({ q: "Նժդեհ", page: 99, limit: 10 });
      expect(page99.total).toBe(2);
      expect(page99.orders).toEqual([]);

      // Plaintext orderNumber match avoids calling decryptPii
      const decryptSpy = jest.spyOn(pii, "decryptPii");
      const plainMatchRow = makeEncryptedRow(7, { orderNumber: "PM-777888" });
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [7], overflow: false });
      mockRepo.fetchOrderSearchChunk.mockResolvedValueOnce([plainMatchRow]);
      mockRepo.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [plainMatchRow] });

      const byOrderNo = await orderService.listOrders({ q: "PM-777888", page: 1, limit: 10 });
      expect(byOrderNo.total).toBe(1);
      expect(decryptSpy).not.toHaveBeenCalled();
      decryptSpy.mockRestore();

      const chunk1 = Array.from({ length: 500 }, (_, i) =>
        makeEncryptedRow(1000 - i, {
          address: pii.encryptPii(i === 10 || i === 250 ? "Մասիս 9" : "Այլ 1"),
        }),
      );
      const chunk2 = [
        makeEncryptedRow(2, { address: pii.encryptPii("Մասիս 9") }),
        makeEncryptedRow(1, { address: pii.encryptPii("Այլ 1") }),
      ];
      mockRepo.fetchOrderSearchChunk.mockClear();
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [], overflow: true });
      mockRepo.fetchOrderSearchChunk
        .mockResolvedValueOnce(chunk1)
        .mockResolvedValueOnce(chunk2);
      mockRepo.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [chunk2[0]] });

      const streamRes = await orderService.listOrders({ q: "Մասիս", page: 3, limit: 1 });
      expect(mockRepo.fetchOrderSearchChunk).toHaveBeenCalledTimes(2);
      expect(streamRes.total).toBe(3);
      expect(streamRes.orders[0].id).toBe(2);
    } finally {
      if (prevKey === undefined) delete process.env.PII_ENCRYPTION_KEY;
      else process.env.PII_ENCRYPTION_KEY = prevKey;
    }
  });

  describe("BUG-14: short / non-phone queries on encrypted orders", () => {
    const prevKey = process.env.PII_ENCRYPTION_KEY;
    beforeEach(() => {
      process.env.PII_ENCRYPTION_KEY = "a".repeat(64);
    });
    afterEach(() => {
      if (prevKey === undefined) delete process.env.PII_ENCRYPTION_KEY;
      else process.env.PII_ENCRYPTION_KEY = prevKey;
    });

    const row = (id, o = {}) => ({
      id,
      orderNumber: `PM-${id}`,
      customerName: "Other",
      phone: pii.encryptPii("091234567"),
      address: pii.encryptPii("Street 1"),
      deliveryDistrict: "X",
      locationResolvedAddress: null,
      createdAt: new Date(Date.UTC(2026, 11, 22, 12, 0, id)),
      ...o,
    });

    test.each([
      ["Armenian 2 chars", "Աբ", { address: "Աբովյան 5" }],
      ["Armenian 1 char", "Ա", { customerName: "Արամ" }],
      ["Latin 2 chars", "ab", { address: "Abovyan 5" }],
      ["numeric 2 digits", "91", {}],
    ])("%s falls back to bounded streaming without blind index", async (_n, q, over) => {
      const match = row(7, over);
      mockRepo.fetchOrderSearchChunk.mockResolvedValueOnce([
        row(8, { phone: pii.encryptPii("055000000") }),
        match,
      ]);
      mockRepo.findAndCountAll.mockResolvedValueOnce({ count: 1, rows: [match] });

      const res = await orderService.listOrders({ q, page: 1, limit: 10 });

      expect(mockRepo.findSearchCandidateIds).not.toHaveBeenCalled();
      const args = mockRepo.fetchOrderSearchChunk.mock.calls[0][0];
      expect(args.tokenFilter).toBeNull();
      expect(args.limit).toBeLessThanOrEqual(500);
      expect(res.total).toBe(1);
      expect(res.orders[0].id).toBe(7);
    });

    test("non-phone text query never passes phoneBlindIndex", async () => {
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [], overflow: false });
      await orderService.listOrders({ q: "Աբովյան", page: 1, limit: 10 });
      expect(mockRepo.findSearchCandidateIds.mock.calls[0][0].phoneBlindIndex).toBeNull();
    });

    test("phone-like query still uses phoneBlindIndex", async () => {
      mockRepo.findSearchCandidateIds.mockResolvedValueOnce({ ids: [], overflow: false });
      await orderService.listOrders({ q: "091234567", page: 1, limit: 10 });
      expect(mockRepo.findSearchCandidateIds.mock.calls[0][0].phoneBlindIndex).toEqual(
        expect.any(String),
      );
    });
  });
});
