"use strict";

const pii = require("../src/lib/piiCrypto");
const mig20261226 = require("../src/migrations/20261226_order_search_tokens");

describe("BUG-13: piiCrypto truncated HMAC search tokens & 20261226 migration", () => {
  const origKey = process.env.PII_ENCRYPTION_KEY;

  afterEach(() => {
    if (origKey === undefined) delete process.env.PII_ENCRYPTION_KEY;
    else process.env.PII_ENCRYPTION_KEY = origKey;
  });

  test("searchTokenHash returns null without key and 16-bit domain-separated ints with key", () => {
    delete process.env.PII_ENCRYPTION_KEY;
    expect(pii.searchTokenHash("t", "աբո")).toBeNull();
    expect(pii.extractOrderSearchTokens({ orderNumber: "PM-123456" })).toEqual([]);
    expect(pii.extractQuerySearchTokens("Աբովյան")).toEqual({
      textTokenHashes: [],
      phoneTokenHashes: [],
    });

    process.env.PII_ENCRYPTION_KEY = "c".repeat(64);
    const tHash = pii.searchTokenHash("t", "091");
    const pHash = pii.searchTokenHash("p", "091");
    expect(Number.isInteger(tHash)).toBe(true);
    expect(tHash).toBeGreaterThanOrEqual(0);
    expect(tHash).toBeLessThanOrEqual(65535);
    expect(Number.isInteger(pHash)).toBe(true);
    expect(pHash).toBeGreaterThanOrEqual(0);
    expect(pHash).toBeLessThanOrEqual(65535);
    expect(tHash).not.toBe(pHash);

    process.env.PII_ENCRYPTION_KEY = "d".repeat(64);
    expect(pii.searchTokenHash("t", "091")).not.toBe(tHash);
  });

  test("order tokens cover encrypted Armenian address, +374/0 phone formats, and never contain plaintext", () => {
    process.env.PII_ENCRYPTION_KEY = "e".repeat(64);
    const plainAddress = "Աբովյան փողոց 15";
    const plainPhone = "+374 91 234567";
    const orderTokens = pii.extractOrderSearchTokens({
      orderNumber: "PM-123456",
      customerName: "Արամ Պետրոսյան",
      deliveryDistrict: "Ք․ Արթիկ",
      phone: pii.encryptPii(plainPhone),
      address: pii.encryptPii(plainAddress),
      locationResolvedAddress: pii.encryptPii("Abovyan 15, Artik"),
    });
    const orderTokenSet = new Set(orderTokens);

    expect(orderTokens.every((t) => Number.isInteger(t) && t >= 0 && t <= 65535)).toBe(true);

    const addrQuery = pii.extractQuerySearchTokens("Աբովյան");
    expect(addrQuery.textTokenHashes.length).toBeGreaterThan(0);
    expect(addrQuery.textTokenHashes.every((h) => orderTokenSet.has(h))).toBe(true);

    const phoneQuery = pii.extractQuerySearchTokens("091234");
    expect(phoneQuery.phoneTokenHashes.length).toBeGreaterThan(0);
    expect(phoneQuery.phoneTokenHashes.every((h) => orderTokenSet.has(h))).toBe(true);

    const longQuery = pii.extractQuerySearchTokens("Աբովյան փողոց 15", 6);
    expect(longQuery.textTokenHashes.length).toBeLessThanOrEqual(6);
    expect(longQuery.textTokenHashes.every((h) => orderTokenSet.has(h))).toBe(true);
  });

  test("20261226 migration creates table/indexes, backfills tokens in batches, is idempotent, and drops cleanly", async () => {
    process.env.PII_ENCRYPTION_KEY = "f".repeat(64);
    const tables = new Set(["orders"]);
    const cols = new Set(["id", "phoneBlindIndex"]);
    const indexes = new Set();
    const tokenPairs = new Set();
    const orders = [
      {
        id: 1,
        orderNumber: "PM-100001",
        customerName: "Անի",
        phone: pii.encryptPii("091234567"),
        address: pii.encryptPii("Աբովյան 1"),
        deliveryDistrict: "Ք․ Արթիկ",
        locationResolvedAddress: null,
        searchTokenVersion: 0,
      },
    ];
    const con = {
      async query(sql, opts = {}) {
        if (/information_schema\.TABLES/i.test(sql)) {
          return [tables.has(opts.replacements[0]) ? [{ 1: 1 }] : []];
        }
        if (/information_schema\.COLUMNS/i.test(sql)) {
          return [cols.has(opts.replacements[1]) ? [{ 1: 1 }] : []];
        }
        if (/information_schema\.STATISTICS/i.test(sql)) {
          return [indexes.has(opts.replacements[1]) ? [{ 1: 1 }] : []];
        }
        if (/ADD COLUMN `searchTokenVersion`/i.test(sql)) {
          cols.add("searchTokenVersion");
          return [{}];
        }
        if (/CREATE INDEX `([^`]+)`/i.test(sql)) {
          indexes.add(RegExp.$1);
          return [{}];
        }
        if (/CREATE TABLE IF NOT EXISTS `order_search_tokens`/i.test(sql)) {
          tables.add("order_search_tokens");
          return [{}];
        }
        if (/SELECT id, orderNumber/i.test(sql)) {
          const pending = orders.filter(
            (o) => o.id > opts.replacements[0] && o.searchTokenVersion === 0,
          );
          return [pending];
        }
        if (/INSERT IGNORE INTO `order_search_tokens`/i.test(sql)) {
          for (let i = 0; i < opts.replacements.length; i += 2) {
            tokenPairs.add(`${opts.replacements[i]}:${opts.replacements[i + 1]}`);
          }
          return [{}];
        }
        if (/UPDATE `orders` SET `searchTokenVersion` = 1/i.test(sql)) {
          for (const id of opts.replacements) {
            const target = orders.find((o) => o.id === id);
            if (target) target.searchTokenVersion = 1;
          }
          return [{}];
        }
        if (/DROP TABLE IF EXISTS `order_search_tokens`/i.test(sql)) {
          tables.delete("order_search_tokens");
          tokenPairs.clear();
          return [{}];
        }
        if (/DROP INDEX `([^`]+)`/i.test(sql)) {
          indexes.delete(RegExp.$1);
          return [{}];
        }
        if (/DROP COLUMN `searchTokenVersion`/i.test(sql)) {
          cols.delete("searchTokenVersion");
          return [{}];
        }
        return [[]];
      },
    };

    await mig20261226.up(con);
    expect(tables.has("order_search_tokens")).toBe(true);
    expect(cols.has("searchTokenVersion")).toBe(true);
    expect(indexes.has("idx_orders_deleted_created_id")).toBe(true);
    expect(indexes.has("idx_orders_deleted_search_ver_id")).toBe(true);
    expect(orders[0].searchTokenVersion).toBe(1);
    expect(tokenPairs.size).toBeGreaterThan(0);

    expect(await mig20261226.backfillOrderSearchTokens(con)).toBe(0);

    await mig20261226.down(con);
    expect(tables.has("order_search_tokens")).toBe(false);
    expect(cols.has("searchTokenVersion")).toBe(false);
    expect(indexes.size).toBe(0);
  });
});
