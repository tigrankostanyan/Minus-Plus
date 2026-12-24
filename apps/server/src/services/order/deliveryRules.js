"use strict";

const { FALLBACK_DELIVERY_DISTRICT } = require("./constants");
const {
  TRANSLITERATION_MAP,
  KNOWN_ARMENIAN_CITIES,
  SETTLEMENT_PREFIX_RE,
  SETTLEMENT_SUFFIX_RE,
  EXPLICIT_PREFIX_RE,
  STREET_OR_PLACE_MARKER_RE,
  STREET_NAME_MARKER_RE,
} = require("./deliverySettlementData");

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeText(raw) {
  return String(raw || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[․։]/g, ".")
    .replace(/եւ/g, "և")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSettlementToken(raw) {
  const token = normalizeText(raw)
    .replace(SETTLEMENT_PREFIX_RE, "")
    .replace(SETTLEMENT_SUFFIX_RE, "")
    .replace(/^[.,;\s]+|[.,;\s]+$/g, "")
    .trim();
  const compact = token.replace(/\s+/g, "");
  if (TRANSLITERATION_MAP[token]) return TRANSLITERATION_MAP[token];
  if (TRANSLITERATION_MAP[compact]) return TRANSLITERATION_MAP[compact];
  return token;
}

function normalizeDeliveryConfig({
  defaultDeliveryDistrict,
  deliveryDistricts,
  deliveryFee,
  freeDeliveryThreshold,
} = {}) {
  const cleanedDistricts = Array.isArray(deliveryDistricts)
    ? Array.from(
        new Set(
          deliveryDistricts
            .map((d) => String(d ?? "").trim().slice(0, 100))
            .filter(Boolean),
        ),
      )
    : [];
  const configuredDefault =
    typeof defaultDeliveryDistrict === "string"
      ? defaultDeliveryDistrict.trim().slice(0, 100)
      : "";
  const zones =
    cleanedDistricts.length > 0
      ? cleanedDistricts
      : [configuredDefault || FALLBACK_DELIVERY_DISTRICT];
  const defaultZone =
    configuredDefault && zones.includes(configuredDefault) ? configuredDefault : zones[0];

  const feeNum = Number(deliveryFee ?? 800);
  const thresholdNum = Number(freeDeliveryThreshold ?? 10000);
  return {
    zones,
    defaultZone,
    deliveryFee: Number.isFinite(feeNum) ? Math.max(0, Math.round(feeNum)) : 800,
    freeThreshold: Number.isFinite(thresholdNum) ? Math.max(0, Math.round(thresholdNum)) : 10000,
  };
}

function matchServedZone(raw, zones) {
  const token = normalizeSettlementToken(raw);
  if (!token || token.length < 2 || !Array.isArray(zones)) return null;
  for (const zone of zones) {
    if (normalizeSettlementToken(zone) === token) {
      return zone;
    }
  }
  return null;
}

function findOutsideCityMatch(text, zones, segments) {
  const normalized = normalizeText(text);
  const servedTokens = new Set((zones || []).map(normalizeSettlementToken));
  const seg0 = segments[0] ? normalizeText(segments[0]) : "";
  const seg1 = segments[1] ? normalizeText(segments[1]) : "";
  const seg0Token = normalizeSettlementToken(segments[0] || "");

  for (const city of KNOWN_ARMENIAN_CITIES) {
    if (servedTokens.has(city.key)) continue;
    for (const alias of city.aliases) {
      const escaped = escapeRegExp(alias);
      if (city.streetNameGuard) {
        const prefixedRe = new RegExp(`(?:^|[\\s,.;])(?:քաղաք|ք\\.|city|town|г\\.)\\s*${escaped}(?=$|[\\s,.;])`, "i");
        if (prefixedRe.test(normalized)) {
          return city.label;
        }
        if (
          seg0Token === alias &&
          !STREET_OR_PLACE_MARKER_RE.test(seg0) &&
          Boolean(seg1) &&
          STREET_NAME_MARKER_RE.test(seg1)
        ) {
          return city.label;
        }
        continue;
      }
      const re = new RegExp(`(?:^|[\\s,.;])(?:քաղաք|ք\\.|գյուղ|գ\\.|city|town|village|г\\.|с\\.)?\\s*${escaped}(?=$|[\\s,.;])`, "i");
      if (re.test(normalized)) {
        return city.label;
      }
    }
  }
  return null;
}

function extractAddressSettlementSignal(address, zones) {
  const trimmed = String(address || "").trim();
  if (!trimmed) return { kind: "none" };
  const segments = trimmed.split(",").map((s) => s.trim()).filter(Boolean);
  const seg0 = segments[0] || "";
  const seg1 = segments[1] || "";

  const outsideCity = findOutsideCityMatch(trimmed, zones, segments);
  if (outsideCity) {
    return { kind: "outside", detectedLabel: outsideCity };
  }

  const seg0Match = matchServedZone(seg0, zones);
  if (seg0Match) {
    return { kind: "served", matchedZone: seg0Match, rawLabel: seg0 };
  }

  const explicitMatch = trimmed.match(EXPLICIT_PREFIX_RE);
  if (explicitMatch) {
    const candidate = explicitMatch[1].trim().split(/\s+/).slice(0, 2).join(" ");
    const candidateZone = matchServedZone(candidate, zones);
    if (!candidateZone && normalizeSettlementToken(candidate).length >= 2) {
      return { kind: "outside", detectedLabel: candidate };
    }
    if (candidateZone) {
      return { kind: "served", matchedZone: candidateZone, rawLabel: candidate };
    }
  }

  if (
    seg0 &&
    seg1 &&
    !/\d/.test(seg0) &&
    !STREET_OR_PLACE_MARKER_RE.test(seg0) &&
    STREET_NAME_MARKER_RE.test(seg1)
  ) {
    const firstZone = matchServedZone(seg0, zones);
    if (firstZone) return { kind: "served", matchedZone: firstZone, rawLabel: seg0 };
    if (normalizeSettlementToken(seg0).length >= 2) {
      return { kind: "outside", detectedLabel: seg0 };
    }
  }

  return { kind: "none" };
}

function extractLocationSettlementSignal(resolvedAddress, zones) {
  const trimmed = String(resolvedAddress || "").trim();
  if (!trimmed) return { kind: "none" };
  const segments = trimmed.split(",").map((s) => s.trim()).filter(Boolean);
  for (const seg of segments) {
    const served = matchServedZone(seg, zones);
    if (served) return { kind: "served", matchedZone: served };
  }
  const outsideCity = findOutsideCityMatch(trimmed, zones, segments);
  if (outsideCity) {
    return { kind: "outside", detectedLabel: outsideCity };
  }
  const first = segments[0] || "";
  if (first && !/\d/.test(first) && !STREET_OR_PLACE_MARKER_RE.test(first)) {
    return { kind: "outside", detectedLabel: first };
  }
  return { kind: "none" };
}

function stripRedundantDistrictPrefix(address, district) {
  let rest = String(address || "").trim();
  const targetToken = normalizeSettlementToken(district);
  if (!rest || !targetToken) return rest;

  for (let i = 0; i < 4; i++) {
    const commaIdx = rest.indexOf(",");
    if (commaIdx !== -1) {
      const head = rest.slice(0, commaIdx).trim();
      if (normalizeSettlementToken(head) === targetToken) {
        rest = rest.slice(commaIdx + 1).trim();
        continue;
      }
    } else if (normalizeSettlementToken(rest) === targetToken) {
      return "";
    }
    break;
  }
  return rest;
}

function normalizeOrderAddress(address, district) {
  const trimmed = String(address || "").trim();
  const stripped = stripRedundantDistrictPrefix(trimmed, district);
  return stripped.length >= 2 ? stripped : trimmed;
}

function formatOrderFullAddress(district, address) {
  const cleanDistrict = String(district || "").trim();
  const cleanRest = stripRedundantDistrictPrefix(address, cleanDistrict);
  if (cleanDistrict && cleanRest) return `${cleanDistrict}, ${cleanRest}`;
  return cleanDistrict || cleanRest || String(address || "").trim();
}

function calculateStandardDeliveryFee(subtotal, { freeThreshold, deliveryFee } = {}) {
  const sub = Number(subtotal) || 0;
  const threshold = Number(freeThreshold) || 0;
  const fee = Math.max(0, Math.round(Number(deliveryFee) || 0));
  if (sub <= 0 || threshold <= 0 || sub >= threshold) return 0;
  return fee;
}

module.exports = {
  normalizeDeliveryConfig,
  normalizeSettlementToken,
  matchServedZone,
  extractAddressSettlementSignal,
  extractLocationSettlementSignal,
  stripRedundantDistrictPrefix,
  normalizeOrderAddress,
  formatOrderFullAddress,
  calculateStandardDeliveryFee,
};
