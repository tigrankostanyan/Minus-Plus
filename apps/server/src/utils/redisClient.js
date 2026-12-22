const { createClient } = require("redis");
const isProduction = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";
// Fail fast: a production deployment without a configured cache backend must
// not start silently on a degraded in-memory cache.
if (isProduction && !process.env.REDIS_SOCKET && !process.env.REDIS_SECRET) {
  console.error(
    "🔴 Production requires REDIS_SOCKET or REDIS_SECRET (rate limiting, cache). Set NODE_ENV=development to run without Redis.",
  );
  process.exit(1);
}
const mockClient = {
  store: new Map(),
  timers: new Map(),
  isOpen: true,
  _clearTimer(key) {
    const existing = this.timers.get(key);
    if (existing) {
      clearTimeout(existing);
      this.timers.delete(key);
    }
  },
  _setTimer(key, seconds) {
    this._clearTimer(key);
    if (!Number.isFinite(seconds) || seconds <= 0) {
      this.store.delete(key);
      return;
    }
    const ms = Math.min(seconds * 1000, 2_147_483_647);
    const t = setTimeout(() => {
      this.timers.delete(key);
      this.store.delete(key);
    }, ms);
    if (typeof t.unref === "function") t.unref();
    this.timers.set(key, t);
  },
  async connect() {
    console.log("⚠️ Using In-Memory Cache (Redis fallback)");
  },
  async get(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  },
  async set(key, value, options = {}) {
    if (options.NX && this.store.has(key)) {
      return null;
    }
    this._clearTimer(key);
    if (!this.store.has(key) && this.store.size >= 5000) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this._clearTimer(oldestKey);
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, value);
    if (options.EX) {
      this._setTimer(key, options.EX);
    }
    return "OK";
  },
  async del(key) {
    this._clearTimer(key);
    this.store.delete(key);
  },
  async getDel(key) {
    const val = this.store.has(key) ? this.store.get(key) : null;
    this._clearTimer(key);
    this.store.delete(key);
    return val;
  },
  async flushAll() {
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
    this.store.clear();
  },
  async sAdd(key, value) {
    let set = this.store.get(key);
    if (!(set instanceof Set)) {
      set = new Set();
      this.store.set(key, set);
    }
    set.add(value);
  },
  async pfAdd(key, value) {
    let set = this.store.get(key);
    if (!(set instanceof Set)) {
      set = new Set();
      this.store.set(key, set);
    }
    const before = set.size;
    set.add(String(value));
    return set.size > before ? 1 : 0;
  },
  async pfCount(key) {
    const set = this.store.get(key);
    return set instanceof Set ? set.size : 0;
  },
  async incr(key) {
    let value = this.store.get(key);
    value = Number(value) || 0;
    value++;
    this.store.set(key, value);
    return value;
  },
  async expire(key, seconds) {
    if (!this.store.has(key)) return 0;
    this._setTimer(key, seconds);
    return 1;
  },
  async zAdd(key, entries) {
    let zset = this.store.get(key);
    if (!(zset instanceof Map)) {
      zset = new Map();
      this.store.set(key, zset);
    }
    const list = Array.isArray(entries) ? entries : [entries];
    for (const item of list) {
      if (item && item.value !== undefined) {
        zset.set(String(item.value), Number(item.score) || 0);
      }
    }
    return zset.size;
  },
  async zRemRangeByScore(key, min, max) {
    const zset = this.store.get(key);
    if (!(zset instanceof Map)) return 0;
    const minNum = min === "-inf" ? -Infinity : Number(min);
    const maxNum = max === "+inf" ? Infinity : Number(max);
    let removed = 0;
    for (const [val, score] of zset.entries()) {
      if (score >= minNum && score <= maxNum) {
        zset.delete(val);
        removed++;
      }
    }
    return removed;
  },
  async zCard(key) {
    const zset = this.store.get(key);
    return zset instanceof Map ? zset.size : 0;
  },
  async ping() {
    return "PONG";
  },
  async quit() {
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
    return "OK";
  },
  on() {},
};
const redisSocket = isTest ? null : process.env.REDIS_SOCKET || null;
const redisUrl = isTest ? null : process.env.REDIS_SECRET || null;
let realClient = null;
let activeClient = mockClient;
let rejectingLogged = false;
let connectionErrorLogged = false;
// In production a cache failure is never transparent: every operation fails
// until the real client reconnects, so rate limiting fails closed. Rejections
// are returned as promises (never thrown synchronously) so that callers using
// `redis.op().catch(...)` still receive the failure instead of crashing.
const rejectWhileDown = (err) => {
  if (!rejectingLogged) {
    rejectingLogged = true;
    console.error(
      "🔴 Redis down; cache operations fail until reconnected:",
      (err && err.message) || "not connected",
    );
  }
  return Promise.reject(new Error("Redis unavailable"));
};
const rejectingFallback = new Proxy(
  {},
  {
    get(_, prop) {
      if (prop === "on") return () => {};
      return (...args) =>
        rejectWhileDown(args.find((a) => a instanceof Error) || null);
    },
  },
);
let fallbackLogged = false;
const logFallback = (err) => {
  if (fallbackLogged) return;
  fallbackLogged = true;
  console.warn("🟡 Redis unavailable, using fallback:", err && err.message);
};
if (redisSocket || redisUrl) {
  const clientOptions = redisSocket
    ? {
        socket: {
          path: redisSocket,
          // Sync require() on Windows stalls the event loop; keep this timeout high.
          connectTimeout: 30000,
          // Keep retrying after the first failure instead of giving up.
          reconnectStrategy: (retries) => Math.min(retries * 250, 3000),
        },
      }
    : {
        url: redisUrl,
        socket: {
          // Sync require() on Windows stalls the event loop; keep this timeout high.
          connectTimeout: 30000,
          // Keep retrying after the first failure instead of giving up.
          reconnectStrategy: (retries) => Math.min(retries * 250, 3000),
        },
      };
  realClient = createClient(clientOptions);
  // Production fails closed from the very first request: until "ready" fires,
  // operations reject instead of silently hitting the in-memory fallback.
  if (isProduction) {
    activeClient = rejectingFallback;
  }
  realClient.on("ready", () => {
    activeClient = realClient;
    rejectingLogged = false;
    connectionErrorLogged = false;
    fallbackLogged = false;
    console.log("🟢 Redis connected ✔————", redisSocket || redisUrl || "");
  });
  realClient.on("reconnecting", () => {
    if (isProduction && activeClient === realClient) {
      activeClient = rejectingFallback;
      console.error("🔴 Redis reconnecting; failing closed until ready.");
    }
  });
  realClient.on("end", () => {
    if (isProduction && activeClient === realClient) {
      activeClient = rejectingFallback;
      console.error("🔴 Redis connection ended; failing closed until reconnected.");
    }
  });
  realClient.on("error", (err) => {
    if (activeClient === realClient) {
      console.error("🔴 Redis error:", err && (err.code || err.message || err));
      return;
    }
    // Never throw inside an event handler (crashes the process); log once
    // while down. Operations themselves fail closed until "ready" fires.
    if (!connectionErrorLogged) {
      connectionErrorLogged = true;
      console.error(
        "🔴 Redis connect error:",
        err && (err.message || err.code || err),
        `(target: ${redisSocket || redisUrl || "none"})`,
      );
    }
  });
}
const redis = new Proxy(
  {},
  {
    get(_, prop) {
      if (prop === "quit" && realClient && typeof realClient.quit === "function") {
        return realClient.quit.bind(realClient);
      }
      const client = activeClient || mockClient;
      if (typeof client[prop] === "function") {
        return client[prop].bind(client);
      }
      return client[prop];
    },
  },
);
(async () => {
  if (!realClient) {
    await mockClient.connect();
    return;
  }
  realClient.connect().catch((err) => {
    if (isProduction) {
      activeClient = rejectingFallback;
    }
    logFallback(err);
  });
})();
module.exports = redis;
