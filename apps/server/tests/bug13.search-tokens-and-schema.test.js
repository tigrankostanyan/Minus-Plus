"use strict";

const pii = require("../src/lib/piiCrypto");
const DB = require("../src/models");

describe("BUG-13: piiCrypto truncated HMAC search tokens & Model-First schema", () => {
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

  test("OrderSearchToken & Order models define table, composite PK, FK CASCADE, and search indexes", () => {
    const { Order, OrderSearchToken } = DB.models;
    expect(OrderSearchToken).toBeDefined();
    expect(OrderSearchToken.getTableName()).toBe("order_search_tokens");
    expect(OrderSearchToken.options.timestamps).toBe(false);

    const { tokenHash, orderId } = OrderSearchToken.rawAttributes;
    expect(tokenHash.primaryKey).toBe(true);
    expect(tokenHash.allowNull).toBe(false);
    expect(tokenHash.type.toSql()).toMatch(/SMALLINT UNSIGNED/i);

    expect(orderId.primaryKey).toBe(true);
    expect(orderId.allowNull).toBe(false);
    expect(orderId.references).toEqual({ model: "orders", key: "id" });
    expect(orderId.onDelete).toBe("CASCADE");

    expect(OrderSearchToken.options.indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "idx_order_search_tokens_order_id",
          fields: ["orderId"],
        }),
      ]),
    );

    expect(Order.associations.searchTokens).toBeDefined();
    expect(OrderSearchToken.associations.order).toBeDefined();
    expect(Order.rawAttributes.searchTokenVersion).toMatchObject({
      allowNull: false,
      defaultValue: 0,
    });
    expect(Order.options.indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "idx_orders_deleted_created_id",
          fields: ["deletedAt", "createdAt", "id"],
        }),
        expect.objectContaining({
          name: "idx_orders_deleted_search_ver_id",
          fields: ["deletedAt", "searchTokenVersion", "id"],
        }),
      ]),
    );
  });
});
