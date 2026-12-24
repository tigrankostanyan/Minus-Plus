const AppError = require("../../utils/appError");
const DB = require("../../models");
const { Contact } = DB.models;
const {
  normalizeDeliveryConfig,
  extractAddressSettlementSignal,
  extractLocationSettlementSignal,
  stripRedundantDistrictPrefix,
  normalizeOrderAddress,
  formatOrderFullAddress,
  calculateStandardDeliveryFee,
} = require("./deliveryRules");
const {
  parseStoreCoords,
  calculateDeliveryDistanceKm,
  calculateDistanceDeliveryFee,
} = require("./deliveryDistance");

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

async function getDeliveryRules() {
  const contact = await Contact.findOne({
    attributes: [
      "freeDeliveryThreshold",
      "deliveryFee",
      "deliveryFeePerKm",
      "storeLat",
      "storeLng",
      "defaultDeliveryDistrict",
      "deliveryDistricts",
    ],
  });
  const normalized = normalizeDeliveryConfig(contact || {});
  const coords = parseStoreCoords(contact || {});
  const rawFeePerKm = contact?.deliveryFeePerKm;
  const parsedFeePerKm =
    rawFeePerKm !== undefined && rawFeePerKm !== null && rawFeePerKm !== ""
      ? Number(rawFeePerKm)
      : NaN;
  return {
    freeThreshold: normalized.freeThreshold,
    deliveryFee: normalized.deliveryFee,
    deliveryFeePerKm:
      Number.isFinite(parsedFeePerKm) && parsedFeePerKm >= 0
        ? Math.round(parsedFeePerKm)
        : null,
    storeLat: coords.lat,
    storeLng: coords.lng,
    defaultDeliveryDistrict:
      typeof contact?.defaultDeliveryDistrict === "string"
        ? contact.defaultDeliveryDistrict.trim().slice(0, 100)
        : "",
    deliveryDistricts: Array.isArray(contact?.deliveryDistricts)
      ? Array.from(
          new Set(
            contact.deliveryDistricts
              .map((d) => String(d ?? "").trim().slice(0, 100))
              .filter(Boolean),
          ),
        )
      : [],
    defaultZone: normalized.defaultZone,
    zones: normalized.zones,
  };
}

async function getDeliveryQuote({ lat, lng, subtotal = 0 }) {
  const rules = await getDeliveryRules();
  const feePerKm = rules.deliveryFeePerKm ?? 100;
  const { distanceKm, source } = await calculateDeliveryDistanceKm({
    storeLat: rules.storeLat,
    storeLng: rules.storeLng,
    destLat: lat,
    destLng: lng,
  });
  const sub = Number(subtotal) || 0;
  const rawDeliveryFee = calculateDistanceDeliveryFee({
    subtotal: 1,
    distanceKm,
    feePerKm,
    freeThreshold: 0,
  });
  const deliveryFee =
    sub > 0
      ? calculateDistanceDeliveryFee({
          subtotal: sub,
          distanceKm,
          feePerKm,
          freeThreshold: rules.freeThreshold,
        })
      : rawDeliveryFee;
  const isFree = sub > 0 && rules.freeThreshold > 0 && sub >= rules.freeThreshold;
  return {
    distanceKm,
    source,
    feePerKm,
    deliveryFee,
    rawDeliveryFee,
    freeDeliveryThreshold: rules.freeThreshold,
    isFree,
    storeLat: rules.storeLat,
    storeLng: rules.storeLng,
  };
}

function resolveDeliveryDistrict(rawDeliveryDistrict, deliveryRules = {}) {
  const raw =
    typeof rawDeliveryDistrict === "string"
      ? rawDeliveryDistrict.trim().slice(0, 100)
      : "";
  const { defaultZone, zones } = normalizeDeliveryConfig(deliveryRules);

  if (!raw) {
    return defaultZone;
  }
  if (!zones.includes(raw)) {
    throw new AppError("Առաքման նշված բնակավայրը չի սպասարկվում", 400);
  }
  return raw;
}

function validateDeliveryAddressArea(address, deliveryRules = {}, resolvedDistrict = "") {
  if (typeof address !== "string" || !address.trim()) return;
  const { zones } = normalizeDeliveryConfig(deliveryRules);
  const signal = extractAddressSettlementSignal(address, zones);

  if (signal.kind === "outside") {
    throw new AppError(
      `«${signal.detectedLabel}» բնակավայրը դուրս է ստանդարտ առաքման գոտուց։ Առաքման պայմանները ճշտվում են անհատապես։`,
      400,
    );
  }
  if (signal.kind === "served" && resolvedDistrict && signal.matchedZone !== resolvedDistrict) {
    throw new AppError(
      `Ընտրված բնակավայրը («${resolvedDistrict}») չի համապատասխանում հասցեում նշված բնակավայրին («${signal.matchedZone}»)`,
      400,
    );
  }
}

function validateDeliveryLocationArea(location, deliveryRules = {}, resolvedDistrict = "") {
  const resolvedAddress =
    typeof location?.locationResolvedAddress === "string"
      ? location.locationResolvedAddress.trim()
      : "";
  if (!resolvedAddress) return;
  const { zones } = normalizeDeliveryConfig(deliveryRules);
  const signal = extractLocationSettlementSignal(resolvedAddress, zones);

  if (signal.kind === "outside") {
    throw new AppError(
      `Քարտեզում նշված կետը («${signal.detectedLabel}») դուրս է ստանդարտ առաքման գոտուց։ Առաքման պայմանները ճշտվում են անհատապես։`,
      400,
    );
  }
  if (signal.kind === "served" && resolvedDistrict && signal.matchedZone !== resolvedDistrict) {
    throw new AppError(
      `Քարտեզի կետը («${signal.matchedZone}») չի համապատասխանում ընտրված բնակավայրին («${resolvedDistrict}»)`,
      400,
    );
  }
}

module.exports = {
  sanitizeMapsUrl,
  getDeliveryRules,
  resolveDeliveryDistrict,
  validateDeliveryAddressArea,
  validateDeliveryLocationArea,
  calculateStandardDeliveryFee,
  calculateDeliveryDistanceKm,
  calculateDistanceDeliveryFee,
  getDeliveryQuote,
  normalizeOrderAddress,
  stripRedundantDistrictPrefix,
  formatOrderFullAddress,
};
