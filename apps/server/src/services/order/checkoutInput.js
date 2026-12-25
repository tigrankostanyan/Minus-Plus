const AppError = require("../../utils/appError");
const { isValidArmenianPhone } = require("../../utils/phone");
const {
  CHECKOUT_PAYMENT_METHODS,
  MAX_ORDER_ITEMS,
  MAX_ITEM_QTY,
} = require("./constants");
const { sanitizeMapsUrl } = require("./delivery");
const { parseStrictPositiveInt } = require("./idempotency");

function validateCheckoutInput(body) {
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
  const deliveryTimeframe =
    typeof body?.deliveryTimeframe === "string"
      ? body.deliveryTimeframe.trim().slice(0, 120) || null
      : null;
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

  return {
    customerName,
    phone,
    address,
    rawDeliveryDistrict,
    payment,
    notes,
    deliveryTimeframe,
    rawItems,
  };
}

function parseOrderLocation(body) {
  const loc = body?.location && typeof body.location === "object" ? body.location : null;
  const rawLat = loc ? Number(loc.lat) : NaN;
  const rawLng = loc ? Number(loc.lng) : NaN;
  const rawAcc = loc ? Number(loc.accuracy) : NaN;
  return {
    locationLat: Number.isFinite(rawLat) && rawLat >= -90 && rawLat <= 90 ? rawLat : null,
    locationLng: Number.isFinite(rawLng) && rawLng >= -180 && rawLng <= 180 ? rawLng : null,
    locationAccuracy:
      Number.isFinite(rawAcc) && rawAcc >= 0 ? Math.min(100000, Math.round(rawAcc)) : null,
    locationMapsUrl: sanitizeMapsUrl(loc?.mapsUrl),
    locationResolvedAddress: loc?.resolvedAddress
      ? String(loc.resolvedAddress).trim().slice(0, 500)
      : null,
  };
}

function parseExpectedUnitPrice(value) {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function normalizeRequestedItems(rawItems) {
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
      rawVariantId: typeof raw?.variantId === "string" ? raw.variantId.trim().slice(0, 64) : "",
      expectedUnitPrice: parseExpectedUnitPrice(raw?.expectedUnitPrice),
    });
  }
  return { parsedRaw, numericIds, skuSet };
}

module.exports = {
  validateCheckoutInput,
  parseOrderLocation,
  parseExpectedUnitPrice,
  normalizeRequestedItems,
};
