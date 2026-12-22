const { escapeLikeSearch } = require("../utils/sqlEscape");
const { sanitizeSearchQuery } = require("../utils/searchSanitize");
const { normalizeArmenianPhone } = require("../utils/phone");
const { blindIndex, decryptPii, isEncrypted } = require("../lib/piiCrypto");
const DB = require("../models");
const { Order } = DB.models;
const { Op, fn, col, literal } = DB.Sequelize;

function safeDecrypt(val) {
  return typeof val === "string" && isEncrypted(val) ? decryptPii(val) : String(val || "");
}

async function getCustomers({ page: rawPage, limit: rawLimit, q: rawQ } = {}) {
  const page = Math.max(1, parseInt(rawPage, 10) || 1);
  const limit = Math.max(1, Math.min(200, parseInt(rawLimit, 10) || 100));
  const offset = (page - 1) * limit;
  const q = sanitizeSearchQuery(rawQ, { mode: "contact", maxLength: 100 });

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

  return {
    total: Number(total) || 0,
    page,
    limit,
    customers,
  };
}

module.exports = { getCustomers };
