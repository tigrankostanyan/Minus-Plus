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

module.exports = {
  sanitizeMapsUrl,
  getDeliveryRules,
  resolveDeliveryDistrict,
};
