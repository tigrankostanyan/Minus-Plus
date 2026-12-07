const routes = require("../routes");
const DB = require("../models");
const redis = require("./redisClient");
const { getMetrics } = require("./metrics");

module.exports = api = (app) => {
  try {
    app.get("/api/v1/health", async (req, res) => {
      let dbOk = false;
      try {
        await Promise.race([
          DB.con.authenticate(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("db_ping_timeout")), 3000),
          ),
        ]);
        dbOk = true;
      } catch {
        dbOk = false;
      }

      let redisStatus = "in-memory";
      let redisOk = true;
      if (process.env.NODE_ENV === "production" || process.env.REDIS_SECRET || process.env.REDIS_SOCKET) {
        try {
          const pong = await Promise.race([
            redis.ping(),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error("redis_ping_timeout")), 3000),
            ),
          ]);
          redisOk = pong === "PONG";
          redisStatus = redisOk ? "connected" : "degraded";
        } catch {
          redisOk = false;
          redisStatus = "disconnected";
        }
      }

      const healthy = dbOk && redisOk;
      const body = {
        status: healthy ? "ok" : "degraded",
        service: "plus-minus-api",
        db: dbOk ? "connected" : "disconnected",
        redis: redisStatus,
        timestamp: new Date().toISOString(),
      };
      if (process.env.NODE_ENV !== "production") {
        body.uptimeSec = Math.round(process.uptime());
        body.metrics = getMetrics();
      }
      res.status(healthy ? 200 : 503).json(body);
    });

    const regs = [
      ["/api/v1/user", routes.user, "user"],
      ["/api/v1/auth", routes.auth, "auth"],
      ["/api/v1/categories", routes.category, "category"],
      ["/api/v1/products", routes.product, "product"],
      ["/api/v1/deals", routes.deal, "deal"],
      ["/api/v1/promo-banners", routes.promoBanner, "promoBanner"],
      ["/api/v1/hero-slides", routes.heroSlide, "heroSlide"],
      ["/api/v1/orders", routes.order, "order"],
      ["/api/v1/faq", routes.faq, "faq"],
      ["/api/v1/image", routes.image, "image"],
      ["/api/v1/contact", routes.contact, "contact"],
      ["/api/v1/admin-menu", routes.adminMenu, "adminMenu"],
      ["/api/v1/about-settings", routes.aboutSetting, "aboutSetting"],
      ["/api/v1/site-settings", routes.siteSetting, "siteSetting"],
      ["/api/v1/admin/analytics", routes.adminAnalytics, "adminAnalytics"],
      // adminDb and security/violation are intentionally unmounted (unused by apps/web).
    ];
    for (const [path, router, name] of regs) {
      if (typeof router !== "function") {
        console.error(
          `[API] skipped ${name}: expected function, got ${typeof router}`,
        );
        continue;
      }
      app.use(path, router);
    }
  } catch (e) {
    console.error("[API] registration error:", e);
    throw e;
  }
};
