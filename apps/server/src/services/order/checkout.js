const AppError = require("../../utils/appError");
const cache = require("../../utils/cache");
const { runInTransaction } = require("../../utils/transaction");
const {
  isPiiEncryptionEnabled,
  extractOrderSearchTokens,
} = require("../../lib/piiCrypto");
const { broadcastAdminOrderEvent } = require("../../lib/sse");
const repo = require("../../repositories/orderRepository");
const DB = require("../../models");
const { Order, OrderItem } = DB.models;
const { PRODUCTS_VERSION_KEY, DEALS_ALL_KEY } = require("../../constants/cache");
const { getProductCacheVersion } = require("../product/cache");
const { ORDER_STATUS, ORDER_CACHE_BUMP_THROTTLE_MS } = require("./constants");
const {
  getDeliveryRules,
  resolveDeliveryDistrict,
  validateDeliveryAddressArea,
  validateDeliveryLocationArea,
  calculateStandardDeliveryFee,
  calculateDeliveryDistanceKm,
  calculateDistanceDeliveryFee,
  normalizeOrderAddress,
} = require("./delivery");
const {
  generateUniqueOrderNumber,
  findByIdempotencyKey,
  markIdempotentReplay,
  assertIdempotencyPayloadMatches,
} = require("./idempotency");
const {
  validateCheckoutInput,
  parseOrderLocation,
  resolveAndLockOrderItems,
} = require("./checkoutPricing");

let _lastOrderCacheVersionBumpAt = 0;

async function createOrder(body) {
  const idempotencyKey =
    typeof body?.idempotencyKey === "string"
      ? body.idempotencyKey.trim().slice(0, 64)
      : null;

  if (idempotencyKey) {
    const existing = await findByIdempotencyKey(idempotencyKey);
    if (existing) {
      assertIdempotencyPayloadMatches(existing, body);
      return markIdempotentReplay(existing);
    }
  }

  const {
    customerName,
    phone,
    address,
    rawDeliveryDistrict,
    payment,
    notes,
    deliveryTimeframe,
    rawItems,
  } = validateCheckoutInput(body);

  const rawExpectedDeliveryFee = body?.expectedDeliveryFee;
  const expectedDeliveryFee =
    rawExpectedDeliveryFee !== undefined &&
    rawExpectedDeliveryFee !== null &&
    rawExpectedDeliveryFee !== ""
      ? (() => {
          const n = Number(rawExpectedDeliveryFee);
          return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
        })()
      : null;

  const rawExpectedDistanceKm = body?.expectedDeliveryDistanceKm;
  const expectedDeliveryDistanceKm =
    rawExpectedDistanceKm !== undefined &&
    rawExpectedDistanceKm !== null &&
    rawExpectedDistanceKm !== ""
      ? (() => {
          const n = Number(rawExpectedDistanceKm);
          return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : null;
        })()
      : null;

  const location = parseOrderLocation(body);
  const deliveryRules = await getDeliveryRules();
  const useDistancePricing =
    deliveryRules.deliveryFeePerKm !== null &&
    deliveryRules.deliveryFeePerKm !== undefined;

  let deliveryDistrict;
  let deliveryDistanceKm = null;
  let deliveryFeePerKm = null;
  let deliveryDistanceSource = null;
  if (useDistancePricing) {
    if (location.locationLat === null || location.locationLng === null) {
      throw new AppError("Խնդրում ենք նշել առաքման վայրը քարտեզի վրա", 400);
    }
    const distanceResult = await calculateDeliveryDistanceKm({
      storeLat: deliveryRules.storeLat,
      storeLng: deliveryRules.storeLng,
      destLat: location.locationLat,
      destLng: location.locationLng,
      maxDistanceKm: deliveryRules.maxDeliveryDistanceKm,
    });
    deliveryDistanceKm = distanceResult.distanceKm;
    deliveryDistanceSource = distanceResult.source;
    deliveryFeePerKm = deliveryRules.deliveryFeePerKm;
    if (
      expectedDeliveryDistanceKm !== null &&
      Math.abs(expectedDeliveryDistanceKm - deliveryDistanceKm) >= 0.1
    ) {
      throw new AppError(
        "Առաքման երթուղու հեռավորությունը և արժեքը թարմացվել են։ Խնդրում ենք ստուգել ամփոփումը և կրկին հաստատել։",
        409,
      );
    }
    const resolvedFirstPart = location.locationResolvedAddress
      ? location.locationResolvedAddress.split(",")[0].trim().slice(0, 100)
      : "";
    deliveryDistrict =
      rawDeliveryDistrict ||
      resolvedFirstPart ||
      deliveryRules.defaultDeliveryDistrict ||
      "Ք․ Արթիկ";
  } else {
    deliveryDistrict = resolveDeliveryDistrict(rawDeliveryDistrict, deliveryRules);
    validateDeliveryAddressArea(address, deliveryRules, deliveryDistrict);
    validateDeliveryLocationArea(location, deliveryRules, deliveryDistrict);
  }
  const normalizedAddress = normalizeOrderAddress(address, deliveryDistrict);

  let created;
  let orderedProductIdentifiers = [];
  try {
    const txResult = await runInTransaction(async (t) => {
      const {
        subtotal,
        itemCount,
        preparedItems,
        orderedProductIdentifiers: itemIdentifiers = [],
      } = await resolveAndLockOrderItems(rawItems, t);

      const deliveryFee = useDistancePricing
        ? calculateDistanceDeliveryFee({
            subtotal,
            distanceKm: deliveryDistanceKm,
            feePerKm: deliveryRules.deliveryFeePerKm,
            freeThreshold: deliveryRules.freeThreshold,
            freeMaxKm: deliveryRules.freeDeliveryMaxKm,
          })
        : calculateStandardDeliveryFee(subtotal, deliveryRules);
      if (expectedDeliveryFee !== null && expectedDeliveryFee !== deliveryFee) {
        throw new AppError(
          "Առաքման արժեքը թարմացվել է։ Խնդրում ենք ստուգել պատվերի ամփոփումը և կրկին հաստատել։",
          409,
        );
      }
      const total = subtotal + deliveryFee;

      const orderNumber = await generateUniqueOrderNumber(t);
      const shouldSyncSearchTokens =
        isPiiEncryptionEnabled() && typeof repo.syncOrderSearchTokens === "function";
      const searchTokens = shouldSyncSearchTokens
        ? extractOrderSearchTokens({
            orderNumber,
            customerName,
            phone,
            address: normalizedAddress,
            deliveryDistrict,
            locationResolvedAddress: location.locationResolvedAddress,
          })
        : [];

      const order = await Order.create(
        {
          orderNumber,
          userId: null, // storefront customers are anonymous
          customerName,
          phone,
          address: normalizedAddress,
          deliveryDistrict,
          ...(shouldSyncSearchTokens ? { searchTokenVersion: 1 } : {}),
          ...location,
          paymentMethod: payment,
          paymentStatus: "pending",
          promoCode: null,
          subtotal,
          discountAmount: 0,
          deliveryFee,
          deliveryDistanceKm,
          deliveryFeePerKm,
          deliveryDistanceSource,
          total,
          itemCount,
          status: ORDER_STATUS.PENDING_APPROVAL,
          deliveryTimeframe: deliveryTimeframe || null,
          statusHistory: [{ status: ORDER_STATUS.PENDING_APPROVAL, at: new Date().toISOString() }],
          idempotencyKey,
          trackingToken: null,
          notes,
        },
        { transaction: t },
      );

      if (shouldSyncSearchTokens && searchTokens.length > 0) {
        await repo.syncOrderSearchTokens(order.id, searchTokens, t);
      }

      await OrderItem.bulkCreate(
        preparedItems.map((item) => ({ ...item, orderId: order.id })),
        { transaction: t },
      );

      await t.commit();
      return { order, orderedProductIdentifiers: itemIdentifiers };
    });
    created = txResult.order;
    orderedProductIdentifiers = txResult.orderedProductIdentifiers || [];
  } catch (err) {
    // Replay the existing order if a concurrent submit wins the idempotencyKey unique constraint.
    if (err?.name === "SequelizeUniqueConstraintError" && idempotencyKey) {
      const existing = await findByIdempotencyKey(idempotencyKey);
      if (existing) {
        assertIdempotencyPayloadMatches(existing, body);
        return markIdempotentReplay(existing);
      }
    }
    throw err;
  }

  // Always invalidate detail keys for ordered products, and throttle full catalog version bumps.
  const nowMs = Date.now();
  const shouldBumpVersion = nowMs - _lastOrderCacheVersionBumpAt >= ORDER_CACHE_BUMP_THROTTLE_MS;
  const cacheTasks = [cache.del(DEALS_ALL_KEY)];
  if (shouldBumpVersion && typeof cache.set === "function") {
    _lastOrderCacheVersionBumpAt = nowMs;
    cacheTasks.push(cache.set(PRODUCTS_VERSION_KEY, String(nowMs), 86400));
  } else {
    const ver = await getProductCacheVersion();
    const detailKeys = new Set();
    for (const ident of orderedProductIdentifiers) {
      const clean = String(ident || "").trim().toLowerCase();
      if (clean) detailKeys.add(`products:v${ver}:detail:${clean}`);
    }
    for (const item of rawItems || []) {
      const id = String(item?.productId ?? item?.id ?? "").trim().toLowerCase();
      if (id) detailKeys.add(`products:v${ver}:detail:${id}`);
    }
    for (const key of detailKeys) {
      cacheTasks.push(cache.del(key));
    }
  }
  await Promise.all(cacheTasks);

  const fullOrder = await repo.findById(created.id);
  broadcastAdminOrderEvent("order_created", fullOrder);
  return fullOrder;
}

module.exports = {
  createOrder,
};
