const AppError = require("../../utils/appError");
const { escapeLikeSearch } = require("../../utils/sqlEscape");
const { sanitizeSearchQuery } = require("../../utils/searchSanitize");
const { normalizeArmenianPhone } = require("../../utils/phone");
const { blindIndex, isPiiEncryptionEnabled } = require("../../lib/piiCrypto");
const repo = require("../../repositories/orderRepository");
const DB = require("../../models");
const { Op } = DB.Sequelize;
const {
  ALLOWED_STATUSES,
  ALL_PAYMENT_METHODS,
  VALID_PAYMENT_STATUSES,
} = require("./constants");
const {
  buildEncryptedOrderSearchMatcher,
  scanEncryptedOrders,
} = require("./encryptedSearch");

async function listOrders(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, parseInt(query.limit, 10) || 20));
  const offset = (page - 1) * limit;
  const where = {};
  if (query.status && ALLOWED_STATUSES.includes(query.status)) {
    where.status = query.status;
  }
  if (query.paymentMethod && ALL_PAYMENT_METHODS.includes(query.paymentMethod)) {
    where.paymentMethod = query.paymentMethod;
  }
  if (query.paymentStatus && VALID_PAYMENT_STATUSES.includes(query.paymentStatus)) {
    where.paymentStatus = query.paymentStatus;
  }

  const q = sanitizeSearchQuery(query.q, { mode: "contact", maxLength: 100 });
  if (q && isPiiEncryptionEnabled()) {
    const matcher = buildEncryptedOrderSearchMatcher(q);
    const { total, pageIds } = await scanEncryptedOrders({
      where,
      matcher,
      offset,
      limit,
    });
    if (pageIds.length === 0) {
      return { orders: [], total, page, limit };
    }
    const { rows } = await repo.findAndCountAll({
      where: { id: pageIds },
      limit: pageIds.length,
      offset: 0,
    });
    return { orders: rows, total, page, limit };
  }

  if (q) {
    const pattern = escapeLikeSearch(q);
    const orConditions = [
      { orderNumber: { [Op.like]: pattern } },
      { customerName: { [Op.like]: pattern } },
      { phone: { [Op.like]: pattern } },
      { address: { [Op.like]: pattern } },
      { deliveryDistrict: { [Op.like]: pattern } },
    ];
    const phoneKey = normalizeArmenianPhone(q) || q.replace(/\s+/g, "");
    const phoneIdx = blindIndex(phoneKey);
    if (phoneIdx) {
      orConditions.push({ phoneBlindIndex: phoneIdx });
    }
    where[Op.or] = orConditions;
  }
  const { count, rows } = await repo.findAndCountAll({ where, limit, offset });
  return { orders: rows, total: count, page, limit };
}

async function getById(id) {
  const order = await repo.findById(id);
  if (!order) throw new AppError("Պատվերը չի գտնվել", 404);
  return order;
}

module.exports = {
  listOrders,
  getById,
};
