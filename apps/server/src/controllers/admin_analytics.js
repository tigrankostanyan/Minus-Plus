const catchAsync = require("../utils/catchAsync");
const cache = require("../utils/cache");
const { escapeLikeSearch } = require("../utils/sqlEscape");
const { sanitizeSearchQuery } = require("../utils/searchSanitize");
const { normalizeArmenianPhone } = require("../utils/phone");
const { blindIndex, decryptPii, isEncrypted } = require("../lib/piiCrypto");
const DB = require("../models");
const {
  Order,
  OrderItem,
  Product,
  Category,
  Deal,
  NewsletterSubscriber,
  ContactMessage,
} = DB.models;
const { Op, fn, col, literal } = DB.Sequelize;
const { serializeFiles } = require("../utils/fileDto");

const ADMIN_DASHBOARD_CACHE_KEY = "admin:analytics:dashboard";
const ADMIN_DASHBOARD_CACHE_TTL = 20;
const CATEGORY_CHART_COLORS = [
  "#10B468",
  "#F59E0B",
  "#0EA5E9",
  "#F43F5E",
  "#8B5CF6",
  "#EA580C",
  "#EC4899",
  "#14B8A6",
  "#6366F1",
  "#84CC16",
];

exports.getDashboardAnalytics = catchAsync(async (req, res) => {
  if (req.query?.fresh !== "1") {
    const cached = await cache.get(ADMIN_DASHBOARD_CACHE_KEY).catch(() => null);
    if (cached) {
      return res.status(200).json({ status: "success", data: cached });
    }
  }
  const now = new Date();
  const rangeStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6));

  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const [
    aggregatedOrders,
    categories,
    categoryCounts,
    productAgg,
    orderAgg,
    todayOrdersAgg,
    totalCustomers,
    activeDeals,
    totalSubscribers,
    totalMessages,
    recentOrders,
    lowStockRows,
  ] = await Promise.all([
    Order.findAll({
      attributes: [
        [literal("DATE(createdAt)"), "day"],
        [fn("COUNT", col("id")), "orders"],
        [
          fn(
            "SUM",
            literal("CASE WHEN status != 'CANCELLED' THEN total ELSE 0 END"),
          ),
          "revenue",
        ],
      ],
      where: { createdAt: { [Op.gte]: rangeStart } },
      group: [literal("DATE(createdAt)")],
      raw: true,
    }),
    Category.findAll({
      attributes: ["id", "name"],
      order: [
        ["sortControl", "ASC"],
        ["id", "ASC"],
      ],
      raw: true,
    }),
    Product.findAll({
      attributes: ["categoryId", [fn("COUNT", col("id")), "cnt"]],
      where: { isActive: true },
      group: ["categoryId"],
      raw: true,
    }),
    Product.findOne({
      attributes: [
        [fn("COUNT", col("id")), "totalProducts"],
        [fn("SUM", literal("CASE WHEN isActive = 1 THEN 1 ELSE 0 END")), "activeProducts"],
        [fn("SUM", literal("CASE WHEN isActive = 0 THEN 1 ELSE 0 END")), "draftProducts"],
        [fn("SUM", literal("CASE WHEN isActive = 1 AND stock > 0 AND stock <= 5 THEN 1 ELSE 0 END")), "lowStockProducts"],
        [fn("SUM", literal("CASE WHEN isActive = 1 AND stock = 0 THEN 1 ELSE 0 END")), "outOfStockProducts"],
      ],
      raw: true,
    }),
    Order.findOne({
      attributes: [
        [fn("COUNT", col("id")), "totalOrders"],
        [fn("SUM", literal("CASE WHEN status = 'PENDING_APPROVAL' THEN 1 ELSE 0 END")), "pendingOrders"],
        [fn("SUM", literal("CASE WHEN status = 'DELIVERED' THEN 1 ELSE 0 END")), "deliveredOrders"],
        [fn("SUM", literal("CASE WHEN status = 'CANCELLED' THEN 1 ELSE 0 END")), "cancelledOrders"],
        [fn("SUM", literal("CASE WHEN status != 'CANCELLED' THEN total ELSE 0 END")), "totalRevenue"],
      ],
      raw: true,
    }),
    Order.findOne({
      attributes: [
        [fn("COUNT", col("id")), "todayOrders"],
        [
          fn(
            "SUM",
            literal("CASE WHEN status != 'CANCELLED' THEN total ELSE 0 END"),
          ),
          "todayRevenue",
        ],
      ],
      where: { createdAt: { [Op.gte]: todayStart } },
      raw: true,
    }),
    Order.findOne({
      attributes: [
        [literal("COUNT(DISTINCT COALESCE(phoneBlindIndex, phone))"), "cnt"],
      ],
      raw: true,
    }).then((row) => Number(row?.cnt) || 0),
    Deal.count({ where: { isActive: true } }),
    NewsletterSubscriber.count({ where: { isActive: true } }),
    ContactMessage.count(),
    Order.findAll({
      include: [{ model: OrderItem, as: "items" }],
      order: [["createdAt", "DESC"]],
      limit: 6,
    }),
    Product.findAll({
      where: { isActive: true, stock: { [Op.lte]: 5 } },
      include: [
        { model: Category, as: "category", attributes: ["id", "slug", "name"] },
        { association: "files" },
      ],
      order: [
        ["stock", "ASC"],
        ["id", "ASC"],
      ],
      limit: 10,
    }),
  ]);

  const totalProducts = Number(productAgg?.totalProducts) || 0;
  const activeProducts = Number(productAgg?.activeProducts) || 0;
  const draftProducts = Number(productAgg?.draftProducts) || 0;
  const lowStockProducts = Number(productAgg?.lowStockProducts) || 0;
  const outOfStockProducts = Number(productAgg?.outOfStockProducts) || 0;

  const totalOrders = Number(orderAgg?.totalOrders) || 0;
  const pendingOrders = Number(orderAgg?.pendingOrders) || 0;
  const deliveredOrders = Number(orderAgg?.deliveredOrders) || 0;
  const cancelledOrders = Number(orderAgg?.cancelledOrders) || 0;
  const totalRevenue = Number(orderAgg?.totalRevenue) || 0;
  const todayOrders = Number(todayOrdersAgg?.todayOrders) || 0;
  const todayRevenue = Number(todayOrdersAgg?.todayRevenue) || 0;

  const countByCategoryId = new Map(
    (categoryCounts || []).map((row) => [Number(row.categoryId), Number(row.cnt) || 0]),
  );

  const byDay = new Map();
  for (const row of aggregatedOrders) {
    const key =
      typeof row.day === "string"
        ? row.day.slice(0, 10)
        : new Date(row.day).toISOString().slice(0, 10);
    byDay.set(key, {
      orders: Number(row.orders) || 0,
      revenue: Number(row.revenue) || 0,
    });
  }

  const activityData = [];
  for (let i = 6; i >= 0; i--) {
    const startOfDay = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i),
    );
    const key = startOfDay.toISOString().slice(0, 10);
    const bucket = byDay.get(key) || { orders: 0, revenue: 0 };

    const day = String(startOfDay.getUTCDate()).padStart(2, "0");
    const month = String(startOfDay.getUTCMonth() + 1).padStart(2, "0");

    activityData.push({
      date: `${day}.${month}`,
      orders: bucket.orders,
      revenue: bucket.revenue,
    });
  }

  const categoryData = categories.map((cat, idx) => ({
    name: cat.name,
    value: countByCategoryId.get(Number(cat.id)) || 0,
    color: CATEGORY_CHART_COLORS[idx % CATEGORY_CHART_COLORS.length],
  }));

  const lowStockList = lowStockRows.map((row) => {
    const plain = row.get ? row.get({ plain: true }) : row;
    return {
      id: plain.sku,
      dbId: plain.id,
      name: plain.name,
      sku: plain.sku,
      unit: plain.unit,
      price: Number(plain.price),
      stock: Number(plain.stock || 0),
      image: plain.image || "",
      files: serializeFiles(plain.files),
      categoryLabel: plain.category?.name || "",
    };
  });

  const payload = {
    activityData,
    categoryData,
    recentOrders,
    lowStockList,
    summary: {
      totalProducts,
      activeProducts,
      draftProducts,
      lowStockProducts,
      outOfStockProducts,
      totalOrders,
      pendingOrders,
      deliveredOrders,
      cancelledOrders,
      todayOrders,
      todayRevenue,
      totalRevenue,
      totalCustomers,
      activeDeals,
      totalSubscribers,
      totalMessages,
    },
  };
  await cache.set(ADMIN_DASHBOARD_CACHE_KEY, payload, ADMIN_DASHBOARD_CACHE_TTL).catch(() => {});

  res.status(200).json({
    status: "success",
    data: payload,
  });
});

exports.getCustomers = catchAsync(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.max(1, Math.min(200, parseInt(req.query.limit, 10) || 100));
  const offset = (page - 1) * limit;
  const q = sanitizeSearchQuery(req.query.q, { mode: "contact", maxLength: 100 });

  const where = {};
  if (q) {
    const pattern = escapeLikeSearch(q);
    const orConditions = [
      { customerName: { [Op.like]: pattern } },
      { phone: { [Op.like]: pattern } },
      { deliveryDistrict: { [Op.like]: pattern } },
      { address: { [Op.like]: pattern } },
    ];
    const phoneKey = normalizeArmenianPhone(q) || q.replace(/\s+/g, "");
    const phoneIdx = blindIndex(phoneKey);
    if (phoneIdx) {
      orConditions.push({ phoneBlindIndex: phoneIdx });
    }
    where[Op.or] = orConditions;
  }

  const customerKeyExpr = literal("COALESCE(`phoneBlindIndex`, `phone`)");

  const [totalRow, grouped] = await Promise.all([
    Order.findOne({
      attributes: [
        [literal("COUNT(DISTINCT COALESCE(`phoneBlindIndex`, `phone`))"), "cnt"],
      ],
      where,
      raw: true,
    }),
    Order.findAll({
      attributes: [
        [customerKeyExpr, "customerKey"],
        [fn("COUNT", col("id")), "ordersCount"],
        [
          fn(
            "SUM",
            literal("CASE WHEN status != 'CANCELLED' THEN total ELSE 0 END"),
          ),
          "totalSpent",
        ],
        [fn("MAX", col("createdAt")), "lastOrderAt"],
        [fn("MAX", col("id")), "latestOrderId"],
      ],
      where,
      group: [customerKeyExpr],
      order: [[literal("lastOrderAt"), "DESC"]],
      limit,
      offset,
      raw: true,
    }),
  ]);
  const total = Number(totalRow?.cnt) || 0;

  const latestIds = grouped.map((g) => g.latestOrderId).filter(Boolean);
  const latestOrders = latestIds.length
    ? await Order.findAll({
        where: { id: latestIds },
        attributes: ["id", "phone", "customerName", "deliveryDistrict", "address", "status"],
        raw: true,
      })
    : [];
  const latestById = new Map(latestOrders.map((o) => [o.id, o]));

  const safeDecrypt = (val) =>
    typeof val === "string" && isEncrypted(val) ? decryptPii(val) : String(val || "");

  const customers = grouped.map((g) => {
    const latest = latestById.get(g.latestOrderId);
    return {
      phone: safeDecrypt(latest?.phone || g.customerKey).trim(),
      customerName: latest?.customerName || "",
      deliveryDistrict: latest?.deliveryDistrict || "",
      address: safeDecrypt(latest?.address),
      ordersCount: Number(g.ordersCount) || 0,
      totalSpent: Number(g.totalSpent) || 0,
      lastOrderAt: g.lastOrderAt,
      lastStatus: latest?.status || "",
    };
  });

  res.status(200).json({
    status: "success",
    total: Number(total) || 0,
    page,
    limit,
    customers,
  });
});
