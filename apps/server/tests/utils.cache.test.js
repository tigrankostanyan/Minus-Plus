"use strict";
// Tests for the cache module using the in-memory mock Redis client (no real Redis needed).
// We isolate redisClient before requiring cache so the mock path is taken.

jest.mock("../src/utils/redisClient", () => {
  const store = new Map();
  return {
    async get(key) { return store.get(key) ?? null; },
    async set(key, value, opts) {
      store.set(key, value);
      if (opts && opts.EX) {
        setTimeout(() => store.delete(key), opts.EX * 1000).unref?.();
      }
    },
    async del(key) { store.delete(key); },
    _store: store,
    _clear() { store.clear(); },
  };
});

const cache = require("../src/utils/cache");
const redis = require("../src/utils/redisClient");

beforeEach(() => redis._clear());

describe("cache.set / cache.get", () => {
  it("stores and retrieves a JSON value", async () => {
    await cache.set("k1", { a: 1 }, 60);
    const result = await cache.get("k1");
    expect(result).toEqual({ a: 1 });
  });

  it("returns null for missing key", async () => {
    expect(await cache.get("missing")).toBeNull();
  });
});

describe("cache.del", () => {
  it("removes the key", async () => {
    await cache.set("k2", "hello");
    await cache.del("k2");
    expect(await cache.get("k2")).toBeNull();
  });
});

describe("cache error resilience", () => {
  it("returns null on get error (does not throw)", async () => {
    const original = redis.get;
    redis.get = async () => { throw new Error("fail"); };
    await expect(cache.get("any")).resolves.toBeNull();
    redis.get = original;
  });

  it("returns false on set error (does not throw)", async () => {
    const original = redis.set;
    redis.set = async () => { throw new Error("fail"); };
    await expect(cache.set("any", "v")).resolves.toBe(false);
    redis.set = original;
  });
});
