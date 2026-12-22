"use strict";

/**
 * Synthetic encrypted-order search benchmark (BUG-14).
 *
 * Usage (DB_NAME MUST contain "perf"; never run against real data):
 *   DB_NAME=plusminus_perf node src/seeds/perfOrderSearch.js --orders=10000
 *
 * Generates fully synthetic orders (no customer data), stores them encrypted with a throw-away
 * PII key + search tokens, then times orderService.listOrders for short/long Armenian,
 * Latin and numeric queries and cross-checks totals against an in-memory ground truth.
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../.env") });

if (!/perf/i.test(process.env.DB_NAME || "")) {
  console.error('Refusing to run: DB_NAME must contain "perf".');
  process.exit(1);
}
// Throw-away key: never the real PII key.
process.env.PII_ENCRYPTION_KEY = "b".repeat(64);
process.env.NODE_ENV = process.env.NODE_ENV || "development";

const arg = (n, d) => {
  const m = process.argv.find((a) => a.startsWith(`--${n}=`));
  return m ? m.split("=")[1] : d;
};
const N = Math.max(1, Number(arg("orders", 10000)));

const DB = require("../models");
const repo = require("../repositories/orderRepository");
const { extractOrderSearchTokens } = require("../lib/piiCrypto");
const orderService = require("../services/order.service");
const { Order } = DB.models;

let seed = 20261222;
const rnd = () => {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 0xffffffff;
};
const pick = (a) => a[Math.floor(rnd() * a.length)];

const NAMES_HY = ["Արամ", "Անի", "Գոռ", "Մարիամ", "Տիգրան", "Լուսինե", "Հայկ", "Նարե", "Արման", "Սեդա"];
const NAMES_LAT = ["Aram", "Ani", "Gor", "Mariam", "Tigran", "Lusine", "Hayk", "Nare", "Arman", "Seda"];
const STREETS_HY = ["Աբովյան", "Շիրակի", "Գարեգին Նժդեհ", "Մասիս", "Տիգրան Մեծ", "Սայաթ-Նովա"];
const STREETS_LAT = ["Abovyan", "Shiraki", "Nzhdeh", "Masis", "Tigran Mets", "Sayat-Nova"];
const DISTRICTS = ["Ք․ Արթիկ", "Հառիճ", "Մարալիկ", "Ազատան", "Պեմզաշեն"];

async function seedOrders() {
  await DB.con.query("SET FOREIGN_KEY_CHECKS=0");
  await DB.con.query("TRUNCATE TABLE `order_search_tokens`");
  await DB.con.query("TRUNCATE TABLE `order_items`");
  await DB.con.query("TRUNCATE TABLE `orders`");
  await DB.con.query("SET FOREIGN_KEY_CHECKS=1");

  const truth = new Map(); // id -> lowercase plaintext fields
  const CHUNK = 1000;
  const start = Date.now();
  for (let base = 0; base < N; base += CHUNK) {
    const batch = [];
    for (let i = base; i < Math.min(N, base + CHUNK); i++) {
      const latin = rnd() < 0.5;
      const o = {
        id: i + 1,
        orderNumber: `PM-${100000 + i}`,
        customerName: `${pick(latin ? NAMES_LAT : NAMES_HY)} ${i}`,
        phone: `0${pick(["91", "93", "94", "95", "96", "98", "99", "77", "55"])}${String(Math.floor(rnd() * 1e6)).padStart(6, "0")}`,
        address: `${pick(latin ? STREETS_LAT : STREETS_HY)} ${1 + Math.floor(rnd() * 99)}`,
        deliveryDistrict: pick(DISTRICTS),
        paymentMethod: "cash",
        paymentStatus: "pending",
        status: "PENDING_APPROVAL",
        subtotal: 1000,
        discountAmount: 0,
        deliveryFee: 0,
        total: 1000,
        itemCount: 1,
        searchTokenVersion: 1,
        createdAt: new Date(Date.UTC(2026, 0, 1) + i * 60000),
        updatedAt: new Date(Date.UTC(2026, 0, 1) + i * 60000),
      };
      batch.push(o);
    }
    await Order.bulkCreate(batch, { validate: false, hooks: false });
    const values = [];
    for (const o of batch) {
      truth.set(o.id, [o.orderNumber, o.customerName, o.deliveryDistrict, o.phone, o.address].map((s) => s.normalize("NFC").toLowerCase()));
      for (const h of new Set(extractOrderSearchTokens(o))) values.push([h, o.id]);
    }
    for (let k = 0; k < values.length; k += 5000) {
      const slice = values.slice(k, k + 5000);
      await DB.con.query(
        `INSERT IGNORE INTO order_search_tokens (tokenHash, orderId) VALUES ${slice.map(() => "(?,?)").join(",")}`,
        { replacements: slice.flat() },
      );
    }
    if ((base / CHUNK) % 10 === 0) process.stdout.write(`  seeded ${Math.min(N, base + CHUNK)}/${N}\r`);
  }
  console.log(`\nSeeded ${N} synthetic orders in ${((Date.now() - start) / 1000).toFixed(1)}s`);
  return truth;
}

async function timeQuery(label, q, truth) {
  const runs = [];
  let res;
  for (let r = 0; r < 3; r++) {
    const t0 = process.hrtime.bigint();
    res = await orderService.listOrders({ q, page: 1, limit: 20 });
    runs.push(Number(process.hrtime.bigint() - t0) / 1e6);
  }
  runs.sort((a, b) => a - b);
  const needle = q.normalize("NFC").toLowerCase();
  let expected = 0;
  for (const f of truth.values()) if (f.some((s) => s.includes(needle))) expected += 1;
  const ok = res.total === expected;
  console.log(
    `${ok ? "OK  " : "FAIL"} ${label.padEnd(28)} q=${JSON.stringify(q).padEnd(14)} total=${String(res.total).padStart(6)} expected=${String(expected).padStart(6)} median=${runs[1].toFixed(0)}ms max=${runs[2].toFixed(0)}ms`,
  );
  return { label, q, total: res.total, expected, ok, medianMs: runs[1], maxMs: runs[2] };
}

(async () => {
  const truth = await seedOrders();
  await DB.con.query("ANALYZE TABLE orders, order_search_tokens");
  const results = [];
  const sample = truth.get(Math.floor(N / 2)); // synthetic row's fields
  const queries = [
    ["Armenian 1 char", "Ա"],
    ["Armenian 2 chars", "Աբ"],
    ["Latin 1 char", "a"],
    ["Latin 2 chars", "ar"],
    ["Digits 2", "91"],
    ["Armenian 3+ (indexed)", "Աբովյան"],
    ["Latin 3+ (indexed)", "Abovyan"],
    ["Order number (unique)", sample[0].toUpperCase()],
    ["Full phone (blind index)", sample[3]],
    ["No match short", "զզ"],
  ];
  for (const [label, q] of queries) results.push(await timeQuery(label, q, truth));
  console.log("JSON_RESULTS " + JSON.stringify({ orders: N, results }));
  await DB.con.close();
  process.exit(results.every((r) => r.ok) ? 0 : 2);
})().catch(async (e) => {
  console.error(e);
  await DB.con.close().catch(() => {});
  process.exit(1);
});
