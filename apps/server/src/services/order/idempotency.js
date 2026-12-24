const crypto = require("crypto");
const AppError = require("../../utils/appError");
const { normalizeArmenianPhone } = require("../../utils/phone");
const { stripRedundantDistrictPrefix } = require("./deliveryRules");
const DB = require("../../models");
const { Order, OrderItem } = DB.models;

function getOrderWithDeletedModel() {
  return typeof Order.scope === "function" ? Order.scope("withDeleted") : Order;
}

async function generateUniqueOrderNumber(t) {
  const OrderAll = getOrderWithDeletedModel();
  for (let i = 0; i < 8; i++) {
    const code = `PM-${crypto.randomInt(100000, 1000000)}`;
    const existing = await OrderAll.findOne({
      where: { orderNumber: code },
      attributes: ["id"],
      transaction: t,
    });
    if (!existing) return code;
  }
  return `PM-${crypto.randomInt(10000000, 100000000)}`;
}

async function findByIdempotencyKey(idempotencyKey) {
  if (typeof idempotencyKey !== "string" || !idempotencyKey.trim()) {
    return null;
  }
  const OrderAll = getOrderWithDeletedModel();
  return OrderAll.findOne({
    where: { idempotencyKey: idempotencyKey.trim().slice(0, 64) },
    include: [{ model: OrderItem, as: "items" }],
  });
}

function markIdempotentReplay(order) {
  if (order && typeof order === "object") {
    Object.defineProperty(order, "__idempotentReplay", {
      value: true,
      enumerable: false,
      configurable: true,
    });
  }
  return order;
}

function parseStrictPositiveInt(value) {
  if (typeof value === "number") {
    return Number.isInteger(value) ? value : NaN;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) return Number(trimmed);
  }
  return NaN;
}

function normalizePhoneForCompare(value) {
  const raw = String(value || "").trim().replace(/\s+/g, "");
  return normalizeArmenianPhone(raw) || raw;
}

function assertIdempotencyPayloadMatches(existing, body) {
  if (!existing || !body || typeof body !== "object") return;

  const incomingName = String(body.customerName ?? body.full_name ?? "").trim();
  if (existing.customerName && incomingName && String(existing.customerName).trim() !== incomingName) {
    throw new AppError("Idempotency key reuse with a different order payload", 409);
  }

  const incomingPhone = normalizePhoneForCompare(body.phone ?? body.phone_number);
  if (existing.phone && incomingPhone && normalizePhoneForCompare(existing.phone) !== incomingPhone) {
    throw new AppError("Idempotency key reuse with a different order payload", 409);
  }

  const incomingAddress = String(body.address ?? "").trim();
  const incomingDistrict = String(body.deliveryDistrict ?? "").trim();
  if (existing.address && incomingAddress) {
    const compareDistrict = existing.deliveryDistrict || incomingDistrict;
    const existingClean =
      stripRedundantDistrictPrefix(existing.address, compareDistrict) ||
      String(existing.address).trim();
    const incomingClean =
      stripRedundantDistrictPrefix(incomingAddress, compareDistrict) ||
      incomingAddress;
    if (existingClean !== incomingClean) {
      throw new AppError("Idempotency key reuse with a different order payload", 409);
    }
  }

  const rawPayment = body.payment ?? body.payment_method;
  const incomingPayment =
    rawPayment !== undefined && rawPayment !== null && String(rawPayment).trim() !== ""
      ? String(rawPayment).trim().toLowerCase()
      : "cash";
  if (existing.paymentMethod && String(existing.paymentMethod).trim().toLowerCase() !== incomingPayment) {
    throw new AppError("Idempotency key reuse with a different order payload", 409);
  }

  if (Array.isArray(existing.items) && existing.items.length > 0 && Array.isArray(body.items)) {
    if (existing.items.length !== body.items.length) {
      throw new AppError("Idempotency key reuse with a different order payload", 409);
    }
    const existingSigs = existing.items.map((item) => ({
      id: String(item.productId ?? ""),
      sku: String(item.productSku ?? ""),
      qty: Number(item.quantity),
      pack: String(item.selectedPack ?? "").trim(),
      variantId: String(item.variantId ?? "").trim(),
    }));
    const unmatched = [...existingSigs];
    for (const raw of body.items) {
      const idOrSku = String(raw?.productId ?? raw?.sku ?? raw?.id ?? "").trim();
      const qty = parseStrictPositiveInt(raw?.quantity);
      const rawPack = typeof raw?.selectedPack === "string" ? raw.selectedPack.trim().slice(0, 100) : "";
      const rawVariantId = typeof raw?.variantId === "string" ? raw.variantId.trim().slice(0, 64) : "";
      const matchIdx = unmatched.findIndex(
        (ex) =>
          (ex.id === idOrSku || ex.sku === idOrSku) &&
          ex.qty === qty &&
          (!rawPack || ex.pack === rawPack) &&
          (!rawVariantId || ex.variantId === rawVariantId),
      );
      if (matchIdx === -1) {
        throw new AppError("Idempotency key reuse with a different order payload", 409);
      }
      unmatched.splice(matchIdx, 1);
    }
  }
}

module.exports = {
  getOrderWithDeletedModel,
  generateUniqueOrderNumber,
  findByIdempotencyKey,
  markIdempotentReplay,
  parseStrictPositiveInt,
  assertIdempotencyPayloadMatches,
};
