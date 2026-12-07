"use strict";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "s".repeat(48);
process.env.CSRF_SECRET = process.env.CSRF_SECRET || "c".repeat(48);
process.env.REDIS_SECRET = "";
process.env.REDIS_SOCKET = "";

const request = require("supertest");
const app = require("../app");

const TEST_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";

describe("API integration (health, CSRF, auth/IDOR, checkout guard, rate limit)", () => {
  test("GET /api/v1/health returns structured status, correlation ID, and metrics", async () => {
    const res = await request(app)
      .get("/api/v1/health")
      .set("User-Agent", TEST_UA);

    expect([200, 503]).toContain(res.status);
    expect(res.headers["x-request-id"]).toBeTruthy();
    expect(res.headers["ratelimit-limit"]).toBeTruthy();
    expect(res.body).toMatchObject({
      service: "plus-minus-api",
    });
    expect(["in-memory", "connected", "degraded"]).toContain(res.body.redis);
    expect(res.body.metrics).toHaveProperty("p95_latency");
    expect(res.body.metrics).toHaveProperty("total_requests");
  });

  test("POST /api/v1/orders rejects missing CSRF token with 403", async () => {
    const res = await request(app)
      .post("/api/v1/orders")
      .set("User-Agent", TEST_UA)
      .send({ customerName: "Արամ", phone: "091234567", address: "Արթիկ 1", items: [] });

    expect(res.status).toBe(403);
  });

  test("CSRF token + honeypot rejection works end-to-end on POST /api/v1/orders", async () => {
    const csrfRes = await request(app)
      .get("/api/v1/user/csrf-token")
      .set("User-Agent", TEST_UA);
    expect(csrfRes.status).toBe(200);
    const csrfToken = csrfRes.body.csrfToken;
    const cookies = csrfRes.headers["set-cookie"];
    expect(csrfToken).toBeTruthy();
    expect(Array.isArray(cookies)).toBe(true);

    const botOrderRes = await request(app)
      .post("/api/v1/orders")
      .set("User-Agent", TEST_UA)
      .set("Cookie", cookies)
      .set("X-CSRF-Token", csrfToken)
      .send({
        website: "https://spam-bot.invalid",
        customerName: "Bot",
        phone: "091234567",
        address: "Artik 1",
        items: [{ productId: "1", quantity: 1 }],
      });
    expect(botOrderRes.status).toBe(400);
    expect(botOrderRes.body.code).toBe("INVALID_REQUEST");

    const invalidPaymentOrderRes = await request(app)
      .post("/api/v1/orders")
      .set("User-Agent", TEST_UA)
      .set("Cookie", cookies)
      .set("X-CSRF-Token", csrfToken)
      .send({
        customerName: "Արամ Պետրոսյան",
        phone: "091234567",
        address: "Արթիկ, Աբովյան 1",
        payment: "invalid_method",
        items: [{ productId: "1", quantity: 1 }],
      });
    expect(invalidPaymentOrderRes.status).toBe(400);
    expect(invalidPaymentOrderRes.body.status).toBe("fail");

    // Removed SMS OTP endpoints must return 404
    for (const removedOtpPath of [
      "/api/v1/orders/otp/send",
      "/api/v1/orders/otp/verify",
    ]) {
      const removedOtpRes = await request(app)
        .post(removedOtpPath)
        .set("User-Agent", TEST_UA)
        .set("Cookie", cookies)
        .set("X-CSRF-Token", csrfToken)
        .send({ phone: "091234567" });
      expect(removedOtpRes.status).toBe(404);
    }

    const removedTrackGet = await request(app)
      .get("/api/v1/orders/track/session")
      .set("User-Agent", TEST_UA);
    expect(removedTrackGet.status).toBe(404);

    for (const trackPath of [
      "/api/v1/orders/track",
      "/api/v1/orders/track/otp/send",
      "/api/v1/orders/track/otp/verify",
      "/api/v1/orders/track/logout",
    ]) {
      const removedTrackPost = await request(app)
        .post(trackPath)
        .set("User-Agent", TEST_UA)
        .set("Cookie", cookies)
        .set("X-CSRF-Token", csrfToken)
        .send({ query: "PM-9999" });
      expect(removedTrackPost.status).toBe(404);
    }

    const lanOriginRes = await request(app)
      .post("/api/v1/orders")
      .set("User-Agent", TEST_UA)
      .set("Origin", "http://192.168.110.231:5000")
      .set("Cookie", cookies)
      .set("X-CSRF-Token", csrfToken)
      .send({
        customerName: "Արամ",
        phone: "091234567",
        address: "Արթիկ 1",
        items: [],
      });
    expect(lanOriginRes.status).toBe(400);

    const removedPromoRes = await request(app)
      .post("/api/v1/promo-codes/validate")
      .set("User-Agent", TEST_UA)
      .set("Cookie", cookies)
      .set("X-CSRF-Token", csrfToken)
      .send({ code: "PLUS10", subtotal: 5000 });
    expect(removedPromoRes.status).toBe(404);
  });

  test("GET /api/v1/reviews/order/PM0000 returns 404 (reviews removed)", async () => {
    const res = await request(app)
      .get("/api/v1/reviews/order/PM0000")
      .set("User-Agent", TEST_UA);
    expect(res.status).toBe(404);
  });

  test("Protected admin endpoints reject unauthenticated requests with 401 (IDOR protection)", async () => {
    const protectedCalls = [
      ["get", "/api/v1/orders"],
      ["get", "/api/v1/orders/1"],
      ["patch", "/api/v1/orders/1/status"],
      ["delete", "/api/v1/orders/1"],
      ["get", "/api/v1/admin/analytics"],
      ["get", "/api/v1/user"],
    ];

    for (const [method, url] of protectedCalls) {
      const req = request(app)[method](url).set("User-Agent", TEST_UA);
      if (method === "patch" || method === "delete") {
        // CSRF is also enforced before auth on state-changing routes; either 401 or 403 blocks access.
        const res = await req.send({});
        expect([401, 403]).toContain(res.status);
      } else {
        const res = await req;
        expect(res.status).toBe(401);
      }
    }
  });
});
