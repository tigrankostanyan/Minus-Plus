const AppError = require("../../utils/appError");
const DB = require("../../models");
const { Contact } = DB.models;
const { FALLBACK_DELIVERY_DISTRICT } = require("./constants");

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

const KNOWN_OUTSIDE_CITIES = [
  { name: "երևան", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?երևան(?=$|[\s,։․])/i, /\byerevan\b/i] },
  { name: "վանաձոր", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?վանաձոր(?=$|[\s,։․])/i, /\bvanadzor\b/i] },
  { name: "կապան", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?կապան(?=$|[\s,։․])/i, /\bkapan\b/i] },
  { name: "գորիս", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?գորիս(?=$|[\s,։․])/i, /\bgoris\b/i] },
  { name: "իջևան", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?իջևան(?=$|[\s,։․])/i, /\bijevan\b/i] },
  { name: "դիլիջան", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?դիլիջան(?=$|[\s,։․])/i, /\bdilijan\b/i] },
  { name: "հրազդան", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?հրազդան(?=$|[\s,։․])/i, /\bhrazdan\b/i] },
  { name: "էջմիածին", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?էջմիածին(?=$|[\s,։․])/i, /\bechmiadzin\b/i] },
  { name: "արմավիր", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?արմավիր(?=$|[\s,։․])/i, /\barmavir\b/i] },
  { name: "արտաշատ", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?արտաշատ(?=$|[\s,։․])/i, /\bartashat\b/i] },
  { name: "աշտարակ", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?աշտարակ(?=$|[\s,։․])/i, /\bashtarak\b/i] },
  { name: "սևան", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?սևան(?=$|[\s,։․])/i, /\bsevan\b/i] },
  { name: "գյումրի", patterns: [/(?:^|[\s,։․])(?:ք[․.]?\s*)?գյումրի(?=$|[\s,։․])/i, /\bgyumri\b/i] },
];

function validateDeliveryAddressArea(address, { defaultDeliveryDistrict, deliveryDistricts } = {}) {
  if (typeof address !== "string" || !address.trim()) return;
  const normalizedAddress = address.trim().toLowerCase();
  const allowedList = Array.isArray(deliveryDistricts) && deliveryDistricts.length > 0
    ? deliveryDistricts
    : [defaultDeliveryDistrict || FALLBACK_DELIVERY_DISTRICT];
  const allowedLower = allowedList.map((d) => String(d || "").toLowerCase());

  for (const city of KNOWN_OUTSIDE_CITIES) {
    const isServed = allowedLower.some((d) => d.includes(city.name));
    if (isServed) continue;
    if (city.patterns.some((re) => re.test(normalizedAddress))) {
      throw new AppError("Առաքման նշված հասցեն դուրս է սպասարկվող տարածքից", 400);
    }
  }
}

module.exports = {
  sanitizeMapsUrl,
  getDeliveryRules,
  resolveDeliveryDistrict,
  validateDeliveryAddressArea,
};
