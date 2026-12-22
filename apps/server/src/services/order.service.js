const crypto = require("crypto");
const AppError = require("../utils/appError");
const cache = require("../utils/cache");
const { runInTransaction } = require("../utils/transaction");
const { escapeLikeSearch } = require("../utils/sqlEscape");
const { sanitizeSearchQuery } = require("../utils/searchSanitize");
const {
  getDefaultPack,
  getPackPrice,
  getPackStockUnits,
  filterCompatiblePackOptions,
  computeLegacyOrderItemStockUnits,
} = require("../utils/packPrice");
const { resolveRegularPrice } = require("../utils/pricing");
const { normalizeArmenianPhone, isValidArmenianPhone } = require("../utils/phone");
const {
  blindIndex,
  isPiiEncryptionEnabled,
  isEncrypted,
  decryptPii,
  extractOrderSearchTokens,
  extractQuerySearchTokens,
} = require("../lib/piiCrypto");
const repo = require("../repositories/orderRepository");
const DB = require("../models");
const { Order, OrderItem, Product, Contact, Deal } = DB.models;
const { Op } = DB.Sequelize;
const {
  PRODUCTS_ALL_KEY,
  PRODUCTS_HOME_KEY,
  PRODUCTS_VERSION_KEY,
  CATEGORIES_ALL_KEY,
  DEALS_ALL_KEY,
} = require("../constants/cache");
const { broadcastAdminOrderEvent } = require("../lib/sse");

const ORDER_STATUS = {
  PENDING_APPROVAL: "PENDING_APPROVAL",
  CONFIRMED: "CONFIRMED",
  OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
};
const ALLOWED_STATUSES = Object.values(ORDER_STATUS);
const CANCELLED_STATUS = ORDER_STATUS.CANCELLED;
const DELIVERED_STATUS = ORDER_STATUS.DELIVERED;
const TERMINAL_STATUSES = new Set([DELIVERED_STATUS, CANCELLED_STATUS]);
const ALLOWED_TRANSITIONS = {
  [ORDER_STATUS.PENDING_APPROVAL]: [
    ORDER_STATUS.CONFIRMED,
    ORDER_STATUS.OUT_FOR_DELIVERY,
    DELIVERED_STATUS,
    CANCELLED_STATUS,
  ],
  [ORDER_STATUS.CONFIRMED]: [
    ORDER_STATUS.OUT_FOR_DELIVERY,
    DELIVERED_STATUS,
    CANCELLED_STATUS,
  ],
  [ORDER_STATUS.OUT_FOR_DELIVERY]: [DELIVERED_STATUS, CANCELLED_STATUS],
  [DELIVERED_STATUS]: [],
  [CANCELLED_STATUS]: [],
};
const CHECKOUT_PAYMENT_METHODS = ["cash", "card"];
const ALL_PAYMENT_METHODS = ["cash", "card"];
const MAX_ORDER_ITEMS = 100;
const MAX_ITEM_QTY = 999;
const MAX_TIMEFRAME_LENGTH = 120;
const FALLBACK_DELIVERY_DISTRICT = "Ք․ Արթիկ";
const MAX_SEARCH_CANDIDATES = 2000;
const SEARCH_CANDIDATE_CHUNK_SIZE = 250;
const SEARCH_STREAM_CHUNK_SIZE = 500;
const SEARCH_ROW_ATTRIBUTES = [
  "id",
  "orderNumber",
  "customerName",
  "phone",
  "address",
  "deliveryDistrict",
  "locationResolvedAddress",
  "createdAt",
];

function sanitizeMapsUrl(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    const isGoogleMapsHost =
      /^(www\.|maps\.)?google\.com$/i.test(host) ||
      /^(maps\.app\.)?goo\.gl$/i.test(host);
    return isGoogleMapsHost ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function getOrderWithDeletedModel() {
  return typeof Order.scope === "function" ? Order.scope("withDeleted") : Order;
}

let _lastOrderCacheVersionBumpAt = 0;
const ORDER_CACHE_BUMP_THROTTLE_MS = 15_000;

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

async function getDeliveryRules() {
  const contact = await Contact.findOne({
    attributes: [
      "freeDeliveryThreshold",
      "deliveryFee",
      "defaultDeliveryDistrict",
      "deliveryDistricts",
    ],
  });
  const deliveryDistricts = Array.isArray(contact?.deliveryDistricts)
    ? Array.from(
        new Set(
          contact.deliveryDistricts
            .map((d) => String(d ?? "").trim().slice(0, 100))
            .filter(Boolean),
        ),
      )
    : [];
  const defaultDeliveryDistrict =
    typeof contact?.defaultDeliveryDistrict === "string"
      ? contact.defaultDeliveryDistrict.trim().slice(0, 100)
      : "";
  return {
    freeThreshold: Number(contact?.freeDeliveryThreshold ?? 10000),
    deliveryFee: Number(contact?.deliveryFee ?? 800),
    defaultDeliveryDistrict,
    deliveryDistricts,
  };
}

function resolveDeliveryDistrict(
  rawDeliveryDistrict,
  { defaultDeliveryDistrict, deliveryDistricts } = {},
) {
  const raw =
    typeof rawDeliveryDistrict === "string"
      ? rawDeliveryDistrict.trim().slice(0, 100)
      : "";
  const configuredDefault =
    typeof defaultDeliveryDistrict === "string"
      ? defaultDeliveryDistrict.trim().slice(0, 100)
      : "";
  const districts = Array.isArray(deliveryDistricts)
    ? Array.from(
        new Set(
          deliveryDistricts
            .map((d) => String(d ?? "").trim().slice(0, 100))
            .filter(Boolean),
        ),
      )
    : [];

  let effectiveDefault;
  let allowedDistricts;
  if (districts.length > 0) {
    effectiveDefault =
      configuredDefault && districts.includes(configuredDefault)
        ? configuredDefault
        : districts[0];
    allowedDistricts = districts;
  } else {
    effectiveDefault = configuredDefault || FALLBACK_DELIVERY_DISTRICT;
    allowedDistricts = [effectiveDefault];
  }

  if (!raw) {
    return effectiveDefault;
  }
  if (!allowedDistricts.includes(raw)) {
    throw new AppError("Առաքման նշված բնակավայրը չի սպասարկվում", 400);
  }
  return raw;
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
  if (existing.address && incomingAddress && String(existing.address).trim() !== incomingAddress) {
    throw new AppError("Idempotency key reuse with a different order payload", 409);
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
    const existingSigs = existing.items
      .map((item) => ({
        id: String(item.productId ?? ""),
        sku: String(item.productSku ?? ""),
        qty: Number(item.quantity),
        pack: String(item.selectedPack ?? "").trim(),
      }));
    const unmatched = [...existingSigs];
    for (const raw of body.items) {
      const idOrSku = String(raw?.productId ?? raw?.sku ?? raw?.id ?? "").trim();
      const qty = parseStrictPositiveInt(raw?.quantity);
      const rawPack = typeof raw?.selectedPack === "string" ? raw.selectedPack.trim().slice(0, 100) : "";
      const matchIdx = unmatched.findIndex(
        (ex) =>
          (ex.id === idOrSku || ex.sku === idOrSku) &&
          ex.qty === qty &&
          (!rawPack || ex.pack === rawPack),
      );
      if (matchIdx === -1) {
        throw new AppError("Idempotency key reuse with a different order payload", 409);
      }
      unmatched.splice(matchIdx, 1);
    }
  }
}

async function createOrder(body) {
  const idempotencyKey =
    typeof body?.idempotencyKey === "string"
      ? body.idempotencyKey.trim().slice(0, 64)
      : null;

  // Idempotency: same key replays the previous order instead of creating a duplicate.
  if (idempotencyKey) {
    const existing = await findByIdempotencyKey(idempotencyKey);
    if (existing) {
      assertIdempotencyPayloadMatches(existing, body);
      return markIdempotentReplay(existing);
    }
  }

  const customerName = String(body?.customerName ?? body?.full_name ?? "").trim();
  const phone = String(body?.phone ?? body?.phone_number ?? "").trim().replace(/\s+/g, "");
  const address = String(body?.address ?? "").trim();
  const rawDeliveryDistrict =
    typeof body?.deliveryDistrict === "string"
      ? body.deliveryDistrict.trim().slice(0, 100)
      : "";
  const rawPayment = body?.payment ?? body?.payment_method;
  let payment = "cash";
  if (rawPayment !== undefined && rawPayment !== null && String(rawPayment).trim() !== "") {
    const normalizedPayment = String(rawPayment).trim().toLowerCase();
    if (!CHECKOUT_PAYMENT_METHODS.includes(normalizedPayment)) {
      throw new AppError("Անվավեր վճարման եղանակ", 400);
    }
    payment = normalizedPayment;
  }
  const notes =
    typeof body?.notes === "string" ? body.notes.trim().slice(0, 500) || null : null;
  const rawItems = Array.isArray(body?.items) ? body.items : [];

  if (!customerName || customerName.length < 2 || customerName.length > 150) {
    throw new AppError("Անուն Ազգանունը պարտադիր է (2-150 նիշ)", 400);
  }
  if (
    phone.length > 50 ||
    !isValidArmenianPhone(phone, { allowEmpty: false })
  ) {
    throw new AppError(
      "Մուտքագրեք վավեր հեռախոսահամար (օր.՝ 091234567 կամ +374 91 234567)",
      400,
    );
  }
  if (!address || address.length < 4 || address.length > 500) {
    throw new AppError("Առաքման հասցեն պարտադիր է (առնվազն 4 նիշ)", 400);
  }
  if (rawItems.length === 0) {
    throw new AppError("Զամբյուղը դատարկ է", 400);
  }
  if (rawItems.length > MAX_ORDER_ITEMS) {
    throw new AppError(`Պատվերում ապրանքների առավելագույն քանակը ${MAX_ORDER_ITEMS} է`, 400);
  }

  const deliveryRules = await getDeliveryRules();
  const { freeThreshold, deliveryFee: baseDeliveryFee } = deliveryRules;
  const deliveryDistrict = resolveDeliveryDistrict(rawDeliveryDistrict, deliveryRules);

  let created;
  try {
    created = await runInTransaction(async (t) => {
      // Validate item inputs upfront and resolve products in a single batch query (no N+1).
      const parsedRaw = [];
      const numericIds = new Set();
      const skuSet = new Set();
      for (const raw of rawItems) {
        const qty = parseStrictPositiveInt(raw?.quantity);
        if (!Number.isInteger(qty) || qty < 1 || qty > MAX_ITEM_QTY) {
          throw new AppError("Ապրանքի քանակը սխալ է", 400);
        }
        const idOrSku = String(raw?.productId ?? raw?.sku ?? raw?.id ?? "").trim();
        if (!idOrSku) throw new AppError("Անվավեր ապրանք պատվերում", 400);

        const numeric = Number(idOrSku);
        const isNumericId = Number.isInteger(numeric) && numeric > 0;
        if (isNumericId) numericIds.add(numeric);
        skuSet.add(idOrSku);

        parsedRaw.push({
          idOrSku,
          numeric: isNumericId ? numeric : null,
          qty,
          rawPack: typeof raw?.selectedPack === "string" ? raw.selectedPack.trim().slice(0, 100) : "",
        });
      }

      const lookupConditions = [];
      if (numericIds.size > 0) lookupConditions.push({ id: Array.from(numericIds) });
      if (skuSet.size > 0) lookupConditions.push({ sku: Array.from(skuSet) });

      const matchedProducts = await Product.findAll({
        where: lookupConditions.length === 1 ? lookupConditions[0] : { [Op.or]: lookupConditions },
        attributes: ["id", "sku", "isActive"],
        transaction: t,
      });

      const foundById = new Map();
      const foundBySku = new Map();
      for (const p of matchedProducts) {
        foundById.set(p.id, p);
        if (p.sku) foundBySku.set(String(p.sku), p);
      }

      const resolvedRequests = [];
      for (const item of parsedRaw) {
        const found =
          (item.numeric !== null ? foundById.get(item.numeric) : undefined) ||
          foundBySku.get(item.idOrSku);
        if (!found || !found.isActive) {
          throw new AppError(`Ապրանքը (${item.idOrSku}) հասանելի չէ`, 404);
        }
        resolvedRequests.push({
          productId: found.id,
          qty: item.qty,
          rawPack: item.rawPack,
        });
      }

      // Lock products in deterministic ascending ID order to prevent InnoDB deadlocks.
      const sortedProductIds = Array.from(new Set(resolvedRequests.map((r) => r.productId))).sort(
        (a, b) => a - b,
      );
      const lockedProducts = await Product.findAll({
        where: { id: sortedProductIds },
        order: [["id", "ASC"]],
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      const productById = new Map(lockedProducts.map((p) => [p.id, p]));

      const now = new Date();
      const activeDeals = await Deal.findAll({
        where: {
          productId: sortedProductIds,
          isActive: true,
          [Op.or]: [{ endsAt: null }, { endsAt: { [Op.gt]: now } }],
        },
        transaction: t,
      });
      const dealByProductId = new Map();
      for (const deal of activeDeals) {
        if (deal.endsAt && new Date(deal.endsAt) <= now) continue;
        const dealPrice = Number(deal.price);
        if (!Number.isFinite(dealPrice) || dealPrice <= 0) continue;
        const existingDealPrice = dealByProductId.get(deal.productId);
        if (existingDealPrice === undefined || dealPrice < existingDealPrice) {
          dealByProductId.set(deal.productId, dealPrice);
        }
      }

    const totalQtyByProductId = new Map();
    const totalStockUnitsByProductId = new Map();
    const resolvedWithPacks = [];

    for (const reqItem of resolvedRequests) {
      const product = productById.get(reqItem.productId);
      if (!product || !product.isActive) {
        throw new AppError("Ապրանքը հասանելի չէ", 404);
      }
      const packOptions = filterCompatiblePackOptions(product.unit, product.packOptions);
      const selectedPack =
        reqItem.rawPack && packOptions.includes(reqItem.rawPack)
          ? reqItem.rawPack
          : getDefaultPack({ unit: product.unit, packOptions });
      const stockUnits = getPackStockUnits(reqItem.qty, product.unit, packOptions, selectedPack);

      totalQtyByProductId.set(
        reqItem.productId,
        (totalQtyByProductId.get(reqItem.productId) || 0) + reqItem.qty,
      );
      totalStockUnitsByProductId.set(
        reqItem.productId,
        (totalStockUnitsByProductId.get(reqItem.productId) || 0) + stockUnits,
      );
      resolvedWithPacks.push({
        reqItem,
        product,
        packOptions,
        selectedPack,
        stockUnits,
      });
    }

    for (const productId of sortedProductIds) {
      const product = productById.get(productId);
      const totalQty = totalQtyByProductId.get(productId) || 0;
      const totalStockUnits = totalStockUnitsByProductId.get(productId) || 0;
      if (!product || !product.isActive) {
        throw new AppError("Ապրանքը հասանելի չէ", 404);
      }
      if (totalQty > MAX_ITEM_QTY) {
        throw new AppError("Ապրանքի քանակը սխալ է", 400);
      }
      if (product.stock < totalStockUnits) {
        throw new AppError(
          `«${product.name}» ապրանքից պահեստում առկա է միայն ${product.stock} հատ`,
          409,
        );
      }
      await product.update({ stock: product.stock - totalStockUnits }, { transaction: t });
    }

    let subtotal = 0;
    let itemCount = 0;
    const preparedItems = [];

    for (const { reqItem, product, packOptions, selectedPack, stockUnits } of resolvedWithPacks) {
      const dealPrice = dealByProductId.get(product.id);
      // Same resolver as the storefront: regular price (expiry-aware), lowered only by an active deal.
      const effectiveProductPrice = resolveRegularPrice(product).price;
      const basePrice =
        dealPrice !== undefined && Math.round(dealPrice) < effectiveProductPrice
          ? Math.round(dealPrice)
          : effectiveProductPrice;
      const unitPrice = getPackPrice(basePrice, product.unit, packOptions, selectedPack);
      const lineTotal = unitPrice * reqItem.qty;
      subtotal += lineTotal;
      itemCount += reqItem.qty;

      preparedItems.push({
        productId: product.id,
        productSku: product.sku,
        productName: product.name,
        productImage: product.image || null,
        selectedPack: String(selectedPack || product.unit).slice(0, 100),
        unitPrice,
        quantity: reqItem.qty,
        stockUnits,
        lineTotal,
      });
    }

    const deliveryFee = subtotal >= freeThreshold || subtotal === 0 ? 0 : baseDeliveryFee;
    const total = subtotal + deliveryFee;

    const orderNumber = await generateUniqueOrderNumber(t);
    const trackingToken = null;
    const loc = body?.location && typeof body.location === "object" ? body.location : null;

    const rawLat = loc ? Number(loc.lat) : NaN;
    const rawLng = loc ? Number(loc.lng) : NaN;
    const rawAcc = loc ? Number(loc.accuracy) : NaN;
    const validLat = Number.isFinite(rawLat) && rawLat >= -90 && rawLat <= 90 ? rawLat : null;
    const validLng = Number.isFinite(rawLng) && rawLng >= -180 && rawLng <= 180 ? rawLng : null;
    const validAcc =
      Number.isFinite(rawAcc) && rawAcc >= 0 ? Math.min(100000, Math.round(rawAcc)) : null;

    const locationResolvedAddress = loc?.resolvedAddress
      ? String(loc.resolvedAddress).trim().slice(0, 500)
      : null;
    const shouldSyncSearchTokens =
      isPiiEncryptionEnabled() && typeof repo.syncOrderSearchTokens === "function";
    const searchTokens = shouldSyncSearchTokens
      ? extractOrderSearchTokens({
          orderNumber,
          customerName,
          phone,
          address,
          deliveryDistrict,
          locationResolvedAddress,
        })
      : [];

    const order = await Order.create(
      {
        orderNumber,
        userId: null, // storefront customers are anonymous; no customer accounts
        customerName,
        phone,
        address,
        deliveryDistrict,
        ...(shouldSyncSearchTokens ? { searchTokenVersion: 1 } : {}),
        locationLat: validLat,
        locationLng: validLng,
        locationAccuracy: validAcc,
        locationMapsUrl: sanitizeMapsUrl(loc?.mapsUrl),
        locationResolvedAddress,
        paymentMethod: payment,
        paymentStatus: "pending",
        promoCode: null,
        subtotal,
        discountAmount: 0,
        deliveryFee,
        total,
        itemCount,
        status: ORDER_STATUS.PENDING_APPROVAL,
        deliveryTimeframe: null,
        statusHistory: [{ status: ORDER_STATUS.PENDING_APPROVAL, at: new Date().toISOString() }],
        idempotencyKey,
        trackingToken,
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
    return order;
    });
  } catch (err) {
    // Concurrent double-submit race: unique constraint on idempotencyKey fires after
    // both requests pass the initial lookup. Replay the already-created order cleanly.
    if (err?.name === "SequelizeUniqueConstraintError" && idempotencyKey) {
      const existing = await findByIdempotencyKey(idempotencyKey);
      if (existing) {
        assertIdempotencyPayloadMatches(existing, body);
        return markIdempotentReplay(existing);
      }
    }
    throw err;
  }

  // Avoid thrashing all catalog & category caches on every order during peak checkout traffic:
  // category counts do not change on stock decrement, and catalog version bumps are throttled
  // to at most once per 15s (cart hydration /products/by-ids always reads fresh DB/no-store).
  const nowMs = Date.now();
  const shouldBumpVersion = nowMs - _lastOrderCacheVersionBumpAt >= ORDER_CACHE_BUMP_THROTTLE_MS;
  const cacheTasks = [cache.del(DEALS_ALL_KEY)];
  if (shouldBumpVersion && typeof cache.set === "function") {
    _lastOrderCacheVersionBumpAt = nowMs;
    cacheTasks.push(cache.set(PRODUCTS_VERSION_KEY, String(nowMs), 86400));
  }
  await Promise.all(cacheTasks);

  const fullOrder = await repo.findById(created.id);

  // Real-time SSE push to all connected admin tabs (internal only, no external APIs).
  broadcastAdminOrderEvent("order_created", fullOrder);

  return fullOrder;
}

function readSearchableField(row, field) {
  const val = row?.[field];
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (!str) return "";
  return isEncrypted(str) ? decryptPii(str) : str;
}

function buildEncryptedOrderSearchMatcher(q) {
  const needle = q.normalize("NFC").toLowerCase();
  const phoneDigitsNeedle = q.replace(/\D/g, "");
  const normalizedPhoneNeedle = normalizeArmenianPhone(q);
  // BUG-14: phoneBlindIndex is only meaningful for phone-like queries. Hashing arbitrary
  // text made 1-2 char queries "indexable" with a blind index that can never match, which
  // skipped the streaming fallback and returned zero results.
  const isPhoneLike = /^[+\d\s()-]+$/.test(q) && phoneDigitsNeedle.length >= 8;
  const phoneIdx = isPhoneLike ? blindIndex(normalizedPhoneNeedle || q.replace(/\s+/g, "")) : null;
  const { textTokenHashes, phoneTokenHashes } = extractQuerySearchTokens(q);

  const matches = (row) => {
    // 1. Check plaintext indexed/non-encrypted columns first (zero decryption when matched).
    const orderNum = String(row?.orderNumber || "").normalize("NFC").toLowerCase();
    if (orderNum.includes(needle)) return true;
    const custName = String(row?.customerName || "").normalize("NFC").toLowerCase();
    if (custName.includes(needle)) return true;
    const dist = String(row?.deliveryDistrict || "").normalize("NFC").toLowerCase();
    if (dist.includes(needle)) return true;

    // 2. Lazily decrypt phone only when needed.
    const rawPhone = readSearchableField(row, "phone");
    if (rawPhone) {
      if (rawPhone.normalize("NFC").toLowerCase().includes(needle)) return true;
      if (normalizedPhoneNeedle || phoneDigitsNeedle.length >= 3) {
        const phoneDigits = rawPhone.replace(/\D/g, "");
        const normalizedRowPhone = normalizeArmenianPhone(rawPhone);
        if (
          (normalizedPhoneNeedle && normalizedRowPhone === normalizedPhoneNeedle) ||
          (phoneDigitsNeedle.length >= 3 &&
            (phoneDigits.includes(phoneDigitsNeedle) ||
              (normalizedRowPhone && normalizedRowPhone.includes(phoneDigitsNeedle))))
        ) {
          return true;
        }
      }
    }

    // 3. Lazily decrypt address and locationResolvedAddress only if still unmatched.
    const addr = readSearchableField(row, "address");
    if (addr && addr.normalize("NFC").toLowerCase().includes(needle)) return true;

    const resolvedAddr = readSearchableField(row, "locationResolvedAddress");
    if (resolvedAddr && resolvedAddr.normalize("NFC").toLowerCase().includes(needle)) {
      return true;
    }

    return false;
  };

  return { matches, phoneIdx, textTokenHashes, phoneTokenHashes };
}

async function fetchFallbackSearchChunk(where, cursor, limit) {
  let finalWhere = where;
  if (
    cursor &&
    cursor.createdAt !== undefined &&
    cursor.id !== undefined &&
    Op.and &&
    Op.lt
  ) {
    finalWhere = {
      [Op.and]: [
        where,
        {
          [Op.or]: [
            { createdAt: { [Op.lt]: cursor.createdAt } },
            { createdAt: cursor.createdAt, id: { [Op.lt]: cursor.id } },
          ],
        },
      ],
    };
  }
  return Order.findAll({
    where: finalWhere,
    attributes: SEARCH_ROW_ATTRIBUTES,
    order: [
      ["createdAt", "DESC"],
      ["id", "DESC"],
    ],
    limit,
    raw: true,
  });
}

async function scanEncryptedOrders({
  where,
  matcher,
  offset,
  limit,
}) {
  let total = 0;
  const pageIds = [];
  const collectMatch = (row) => {
    if (!matcher.matches(row)) return;
    if (total >= offset && pageIds.length < limit) {
      pageIds.push(row.id);
    }
    total += 1;
  };

  const hasRepoSearch =
    typeof repo.findSearchCandidateIds === "function" &&
    typeof repo.fetchOrderSearchChunk === "function";
  const canUseIndexedTier =
    hasRepoSearch &&
    (matcher.textTokenHashes.length > 0 ||
      matcher.phoneTokenHashes.length > 0 ||
      Boolean(matcher.phoneIdx));

  if (canUseIndexedTier) {
    let { ids: candidateIds, overflow } = await repo.findSearchCandidateIds({
      filters: where,
      textTokenHashes: matcher.textTokenHashes,
      phoneTokenHashes: matcher.phoneTokenHashes,
      phoneBlindIndex: matcher.phoneIdx,
      maxCandidates: MAX_SEARCH_CANDIDATES + 1,
    });

    if (!overflow && typeof repo.hasUnindexedOrders === "function" && (await repo.hasUnindexedOrders(where))) {
      const merged = new Set(candidateIds);
      let unindexedCursor = null;
      while (!overflow) {
        const chunk = await repo.fetchOrderSearchChunk({
          filters: where,
          onlyUnindexed: true,
          cursor: unindexedCursor,
          limit: SEARCH_STREAM_CHUNK_SIZE,
        });
        if (!Array.isArray(chunk) || chunk.length === 0) break;
        for (const row of chunk) {
          if (matcher.matches(row)) {
            merged.add(Number(row.id));
            if (merged.size > MAX_SEARCH_CANDIDATES) {
              overflow = true;
              break;
            }
          }
        }
        if (chunk.length < SEARCH_STREAM_CHUNK_SIZE) break;
        const last = chunk[chunk.length - 1];
        if (
          unindexedCursor &&
          unindexedCursor.id === last.id &&
          unindexedCursor.createdAt === last.createdAt
        ) {
          break;
        }
        unindexedCursor = { createdAt: last.createdAt, id: last.id };
      }
      if (!overflow) {
        candidateIds = Array.from(merged);
      }
    }

    if (!overflow) {
      if (candidateIds.length === 0) {
        return { total: 0, pageIds: [] };
      }
      let cursor = null;
      while (true) {
        const chunk = await repo.fetchOrderSearchChunk({
          filters: where,
          candidateIds,
          cursor,
          limit: SEARCH_CANDIDATE_CHUNK_SIZE,
        });
        if (!Array.isArray(chunk) || chunk.length === 0) break;
        for (const row of chunk) {
          collectMatch(row);
        }
        if (chunk.length < SEARCH_CANDIDATE_CHUNK_SIZE) break;
        const last = chunk[chunk.length - 1];
        if (cursor && cursor.id === last.id && cursor.createdAt === last.createdAt) {
          break;
        }
        cursor = { createdAt: last.createdAt, id: last.id };
      }
      return { total, pageIds };
    }
  }

  // Tier 2: bounded keyset-chunked streaming fallback (never loads all orders at once).
  const tokenFilter =
    matcher.textTokenHashes.length > 0 ||
    matcher.phoneTokenHashes.length > 0 ||
    matcher.phoneIdx
      ? {
          textTokenHashes: matcher.textTokenHashes,
          phoneTokenHashes: matcher.phoneTokenHashes,
          phoneBlindIndex: matcher.phoneIdx,
        }
      : null;

  let cursor = null;
  while (true) {
    const chunk =
      typeof repo.fetchOrderSearchChunk === "function"
        ? await repo.fetchOrderSearchChunk({
            filters: where,
            tokenFilter,
            cursor,
            limit: SEARCH_STREAM_CHUNK_SIZE,
          })
        : await fetchFallbackSearchChunk(where, cursor, SEARCH_STREAM_CHUNK_SIZE);
    if (!Array.isArray(chunk) || chunk.length === 0) break;
    for (const row of chunk) {
      collectMatch(row);
    }
    if (chunk.length < SEARCH_STREAM_CHUNK_SIZE) break;
    const last = chunk[chunk.length - 1];
    if (cursor && cursor.id === last.id) {
      break;
    }
    cursor = {
      createdAt: last.createdAt,
      createdAtCursor: last.createdAtCursor,
      id: last.id,
    };
  }

  return { total, pageIds };
}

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
  if (
    query.paymentStatus &&
    ["pending", "paid", "failed", "refunded"].includes(query.paymentStatus)
  ) {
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

async function listStockReviewItems({ page = 1, limit = 50 } = {}) {
  const safeLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 50));
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const { count, rows } = await OrderItem.findAndCountAll({
    where: { stockUnitsStatus: "needs_review" },
    order: [["id", "ASC"]],
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit,
  });
  const orderIds = Array.from(new Set(rows.map((r) => r.orderId)));
  const orders = orderIds.length
    ? await Order.findAll({
        where: { id: orderIds },
        attributes: ["id", "orderNumber", "status", "createdAt"],
        raw: true,
      })
    : [];
  const byId = new Map(orders.map((o) => [o.id, o]));
  const items = rows.map((r) => {
    const o = byId.get(r.orderId);
    return {
      ...r.toJSON(),
      orderNumber: o?.orderNumber ?? null,
      orderStatus: o?.status ?? null,
      orderCreatedAt: o?.createdAt ?? null,
    };
  });
  return { items, total: count, page: safePage, limit: safeLimit };
}

async function resolveStockReviewItem(itemId, stockUnits) {
  const units = Number(stockUnits);
  if (!Number.isInteger(units) || units < 1 || units > 1000000) {
    throw new AppError("stockUnits must be a positive integer", 400);
  }
  const item = await OrderItem.findByPk(itemId);
  if (!item || item.stockUnitsStatus !== "needs_review") {
    throw new AppError("Review item not found", 404);
  }
  await item.update({ stockUnits: units, stockUnitsStatus: "resolved" });
  return item;
}

async function getById(id) {
  const order = await repo.findById(id);
  if (!order) throw new AppError("Պատվերը չի գտնվել", 404);
  return order;
}

async function restoreOrderInventory(items, t) {
  // BUG-11: never restore stock from unverified legacy quantities.
  const unresolved = items.filter(
    (i) => i.stockUnitsStatus === "needs_review" && !(Number(i.stockUnits) > 0),
  );
  if (unresolved.length > 0) {
    throw new AppError(
      `Պատվերի ապրանքների քանակները պահանջում են ձեռքով ստուգում (order item ids: ${unresolved
        .map((i) => i.id)
        .join(", ")})`,
      409,
    );
  }
  const itemsByProductId = new Map();
  for (const item of items) {
    if (!item.productId || !item.quantity) continue;
    const list = itemsByProductId.get(item.productId) || [];
    list.push(item);
    itemsByProductId.set(item.productId, list);
  }
  const sortedIds = Array.from(itemsByProductId.keys()).sort((a, b) => a - b);
  if (sortedIds.length > 0) {
    const products = await Product.findAll({
      where: { id: sortedIds },
      order: [["id", "ASC"]],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    for (const product of products) {
      const productItems = itemsByProductId.get(product.id) || [];
      let addStockUnits = 0;
      for (const item of productItems) {
        addStockUnits += computeLegacyOrderItemStockUnits(item, product);
      }
      if (addStockUnits > 0) {
        await product.update({ stock: product.stock + addStockUnits }, { transaction: t });
      }
    }
  }
}

async function updateStatus(id, body, actorId = null) {
  let inventoryRestored = false;

  const updatedOrder = await runInTransaction(async (t) => {
    const order = await Order.findByPk(id, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!order) throw new AppError("Պատվերը չի գտնվել", 404);

    const updates = {};
    const rawTimeframe =
      body.deliveryTimeframe !== undefined
        ? body.deliveryTimeframe
        : body.delivery_timeframe;
    const hasTimeframeInput = rawTimeframe !== undefined;
    const cleanTimeframe =
      typeof rawTimeframe === "string" ? rawTimeframe.trim() : "";

    if (cleanTimeframe.length > MAX_TIMEFRAME_LENGTH) {
      throw new AppError(
        `Առաքման ժամկետը չափազանց երկար է (առավելագույնը ${MAX_TIMEFRAME_LENGTH} նիշ)`,
        400,
      );
    }

    if (body.status !== undefined && body.status !== order.status) {
      if (!ALLOWED_STATUSES.includes(body.status)) {
        throw new AppError("Անվավեր պատվերի կարգավիճակ", 400);
      }
      if (TERMINAL_STATUSES.has(order.status)) {
        throw new AppError(
          "Ավարտված կամ չեղարկված պատվերի կարգավիճակը հնարավոր չէ փոխել",
          400,
        );
      }
      const allowedNext = ALLOWED_TRANSITIONS[order.status] || [];
      if (!allowedNext.includes(body.status)) {
        throw new AppError(
          `Անթույլատրելի անցում՝ «${order.status}» → «${body.status}»`,
          400,
        );
      }

      let resolvedTimeframe = order.deliveryTimeframe || null;
      if (hasTimeframeInput) {
        resolvedTimeframe = cleanTimeframe || null;
        updates.deliveryTimeframe = resolvedTimeframe;
      }

      if (body.status === CANCELLED_STATUS) {
        const items = await OrderItem.findAll({
          where: { orderId: order.id },
          transaction: t,
        });
        await restoreOrderInventory(items, t);
        inventoryRestored = true;
      }
      updates.status = body.status;
      const currentHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];
      updates.statusHistory = [
        ...currentHistory,
        {
          status: body.status,
          at: new Date().toISOString(),
          ...(body.status === ORDER_STATUS.CONFIRMED && resolvedTimeframe
            ? { deliveryTimeframe: resolvedTimeframe }
            : {}),
          ...(actorId ? { changedBy: actorId } : {}),
        },
      ];
    } else if (hasTimeframeInput) {
      if (
        order.status === ORDER_STATUS.CONFIRMED ||
        order.status === ORDER_STATUS.OUT_FOR_DELIVERY
      ) {
        updates.deliveryTimeframe = cleanTimeframe || null;
      }
    }
    if (body.paymentStatus !== undefined) {
      if (!["pending", "paid", "failed", "refunded"].includes(body.paymentStatus)) {
        throw new AppError("Անվավեր վճարման կարգավիճակ", 400);
      }
      updates.paymentStatus = body.paymentStatus;
    }
    if (body.notes !== undefined) {
      updates.notes =
        typeof body.notes === "string" ? body.notes.trim() || null : null;
    }

    await order.update(updates, { transaction: t });
    await t.commit();
    return order;
  });

  if (inventoryRestored) {
    await Promise.all([
      cache.del(PRODUCTS_ALL_KEY),
      cache.del(PRODUCTS_HOME_KEY),
      cache.del(`${PRODUCTS_HOME_KEY}:card`),
      typeof cache.set === "function"
        ? cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400)
        : Promise.resolve(),
      cache.del(CATEGORIES_ALL_KEY),
      cache.del(DEALS_ALL_KEY),
    ]);
  }
  const fullOrder = await repo.findById(updatedOrder.id);
  broadcastAdminOrderEvent("order_updated", fullOrder);
  return fullOrder;
}

async function removeOrder(id) {
  let inventoryRestored = false;

  await runInTransaction(async (t) => {
    const order = await Order.findByPk(id, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!order) throw new AppError("Պատվերը չի գտնվել", 404);

    if (!TERMINAL_STATUSES.has(order.status)) {
      const items = await OrderItem.findAll({
        where: { orderId: order.id },
        transaction: t,
      });
      await restoreOrderInventory(items, t);
      inventoryRestored = true;
    }

    await order.update({ deletedAt: new Date() }, { transaction: t });
    await t.commit();
  });

  if (inventoryRestored) {
    await Promise.all([
      cache.del(PRODUCTS_ALL_KEY),
      cache.del(PRODUCTS_HOME_KEY),
      cache.del(`${PRODUCTS_HOME_KEY}:card`),
      typeof cache.set === "function"
        ? cache.set(PRODUCTS_VERSION_KEY, String(Date.now()), 86400)
        : Promise.resolve(),
      cache.del(CATEGORIES_ALL_KEY),
      cache.del(DEALS_ALL_KEY),
    ]);
  }
  broadcastAdminOrderEvent("order_deleted", { id: Number(id) });
  return true;
}

module.exports = {
  ORDER_STATUS,
  ALLOWED_STATUSES,
  ALLOWED_TRANSITIONS,
  CHECKOUT_PAYMENT_METHODS,
  ALL_PAYMENT_METHODS,
  createOrder,
  resolveDeliveryDistrict,
  findByIdempotencyKey,
  listOrders,
  getById,
  listStockReviewItems,
  resolveStockReviewItem,
  updateStatus,
  removeOrder,
};
