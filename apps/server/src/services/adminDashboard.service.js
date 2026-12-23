const cache = require("../utils/cache");
const { serializeFiles } = require("../utils/fileDto");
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

const ADMIN_DASHBOARD_CACHE_KEY = "admin:analytics:dashboard";
const ADMIN_DASHBOARD_CACHE_TTL = 20;
// Actual revenue: only paid orders that are confirmed or beyond (never pending/cancelled/unpaid).
const PAID_REVENUE_SQL = literal(
  "CASE WHEN status IN ('CONFIRMED','OUT_FOR_DELIVERY','DELIVERED') AND paymentStatus = 'paid' THEN total ELSE 0 END",
);
// Gross value of all non-cancelled orders (shown separately from revenue).
const ORDER_VALUE_SQL = literal("CASE WHEN status != 'CANCELLED' THEN total ELSE 0 END");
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

async function getDashboardAnalytics({ fresh = false } = {}) {
  if (!fresh) {
    const cached = await cache.get(ADMIN_DASHBOARD_CACHE_KEY).catch(() => null);
    if (cached) return cached;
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
        [fn("SUM", PAID_REVENUE_SQL), "revenue"],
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
        [fn("SUM", literal("CASE WHEN status IN ('PENDING_APPROVAL','CONFIRMED','OUT_FOR_DELIVERY') THEN 1 ELSE 0 END")), "activeOrders"],
        [fn("SUM", PAID_REVENUE_SQL), "totalRevenue"],
        [fn("SUM", ORDER_VALUE_SQL), "totalOrderValue"],
      ],
      raw: true,
    }),
    Order.findOne({
      attributes: [
        [fn("COUNT", col("id")), "todayOrders"],
        [fn("SUM", PAID_REVENUE_SQL), "todayRevenue"],
        [fn("SUM", ORDER_VALUE_SQL), "todayOrderValue"],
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
      totalProducts: Number(productAgg?.totalProducts) || 0,
      activeProducts: Number(productAgg?.activeProducts) || 0,
      draftProducts: Number(productAgg?.draftProducts) || 0,
      lowStockProducts: Number(productAgg?.lowStockProducts) || 0,
      outOfStockProducts: Number(productAgg?.outOfStockProducts) || 0,
      totalOrders: Number(orderAgg?.totalOrders) || 0,
      pendingOrders: Number(orderAgg?.pendingOrders) || 0,
      activeOrders: Number(orderAgg?.activeOrders) || 0,
      deliveredOrders: Number(orderAgg?.deliveredOrders) || 0,
      cancelledOrders: Number(orderAgg?.cancelledOrders) || 0,
      todayOrders: Number(todayOrdersAgg?.todayOrders) || 0,
      todayRevenue: Number(todayOrdersAgg?.todayRevenue) || 0,
      totalRevenue: Number(orderAgg?.totalRevenue) || 0,
      totalOrderValue: Number(orderAgg?.totalOrderValue) || 0,
      todayOrderValue: Number(todayOrdersAgg?.todayOrderValue) || 0,
      totalCustomers,
      activeDeals,
      totalSubscribers,
      totalMessages,
    },
  };
  await cache.set(ADMIN_DASHBOARD_CACHE_KEY, payload, ADMIN_DASHBOARD_CACHE_TTL).catch(() => {});

  return payload;
}

module.exports = { getDashboardAnalytics };
