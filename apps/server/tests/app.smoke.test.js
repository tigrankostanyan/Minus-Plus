// Smoke test: the whole Express app must assemble (this class of bug - a route
// pointing at a removed controller - previously crashed the server at boot).
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "s".repeat(48);
process.env.CSRF_SECRET = process.env.CSRF_SECRET || "c".repeat(48);
process.env.REDIS_SECRET = "";
process.env.REDIS_SOCKET = "";

const request = require("supertest");
const app = require("../app");
const routes = require("../src/routes");

const TEST_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";

describe("app smoke", () => {
  test("every mounted router is a function", () => {
    for (const name of [
      "user", "auth", "category", "product", "deal", "promoBanner", "heroSlide",
      "order", "faq", "image", "contact", "adminMenu", "aboutSetting",
      "siteSetting", "adminAnalytics",
    ]) {
      expect(typeof routes[name]).toBe("function");
    }
  });

  test("customer-account, promo-code, and review surfaces are gone", () => {
    expect(routes.profile).toBeUndefined();
    expect(routes.promoCode).toBeUndefined();
    expect(routes.review).toBeUndefined();
  });

  test("unknown API path returns 404 JSON", async () => {
    const res = await request(app)
      .get("/api/v1/definitely-not-here")
      .set("User-Agent", TEST_UA);
    expect(res.status).toBe(404);
  });

  test("removed customer, tracking, promo-code, and review endpoints return 404 or 401", async () => {
    for (const p of [
      "/api/v1/profile",
      "/api/v1/review",
      "/api/v1/promo-codes",
      "/api/v1/orders/my",
      "/api/v1/orders/track/session",
      "/api/v1/reviews/order/PM0000",
      "/api/v1/reviews/product/pm-1",
    ]) {
      const res = await request(app).get(p).set("User-Agent", TEST_UA);
      expect([401, 404]).toContain(res.status);
    }
  });

  test("old GET order-number tracking endpoint no longer exists", async () => {
    const res = await request(app)
      .get("/api/v1/orders/track/PM-123456")
      .set("User-Agent", TEST_UA);
    expect(res.status).toBe(404);
  });
});
