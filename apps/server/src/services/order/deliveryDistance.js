"use strict";

const AppError = require("../../utils/appError");
const cache = require("../../utils/cache");

const DEFAULT_STORE_COORDS = { lat: 40.6175, lng: 43.965 };
const DEFAULT_FEE_PER_KM = 100;
const ROAD_DISTANCE_FALLBACK_FACTOR = 1.25;
const MAX_DELIVERY_DISTANCE_KM = 300;
const OSRM_TIMEOUT_MS = 2500;
const ROUTE_CACHE_TTL_SECONDS = 3600;
const ESTIMATE_CACHE_TTL_SECONDS = 120;
const EARTH_RADIUS_KM = 6371;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

function isValidLatLng(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return EARTH_RADIUS_KM * c;
}

function roundDistanceKm(km) {
  if (!Number.isFinite(km) || km <= 0 || km < 0.05) return 0;
  return Math.max(0.1, Math.round(km * 10) / 10);
}

function normalizeMaxDistanceKm(raw) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : MAX_DELIVERY_DISTANCE_KM;
}

function outOfRangeError(maxKm) {
  return new AppError(
    `Նշված հասցեն դուրս է առաքման հասանելի հեռավորությունից (առավելագույնը ${maxKm} կմ)`,
    400,
  );
}

function parseStoreCoords(contact = {}) {
  const rawLat = contact?.storeLat;
  const rawLng = contact?.storeLng;
  const lat = rawLat !== null && rawLat !== undefined && rawLat !== "" ? Number(rawLat) : NaN;
  const lng = rawLng !== null && rawLng !== undefined && rawLng !== "" ? Number(rawLng) : NaN;
  if (isValidLatLng(lat, lng)) {
    return { lat, lng };
  }
  return { ...DEFAULT_STORE_COORDS };
}

function isFreeDeliveryEligible({ subtotal, distanceKm, freeThreshold, freeMaxKm }) {
  const sub = Number(subtotal) || 0;
  const threshold = Number(freeThreshold) || 0;
  if (sub <= 0 || threshold <= 0 || sub < threshold) return false;
  const rawMaxKm =
    freeMaxKm !== null && freeMaxKm !== undefined && freeMaxKm !== "" ? Number(freeMaxKm) : NaN;
  const maxFreeKm = Number.isFinite(rawMaxKm) && rawMaxKm > 0 ? rawMaxKm : null;
  if (maxFreeKm === null) return true;
  const km = Math.max(0, roundDistanceKm(Number(distanceKm) || 0));
  return km <= maxFreeKm;
}

async function calculateDeliveryDistanceKm({
  storeLat,
  storeLng,
  destLat,
  destLng,
  maxDistanceKm = MAX_DELIVERY_DISTANCE_KM,
}) {
  const sLat = Number(storeLat);
  const sLng = Number(storeLng);
  const dLat = Number(destLat);
  const dLng = Number(destLng);
  const maxKm = normalizeMaxDistanceKm(maxDistanceKm);

  if (!isValidLatLng(sLat, sLng) || !isValidLatLng(dLat, dLng)) {
    throw new AppError("Անվավեր քարտեզի կոորդինատներ", 400);
  }

  const directKm = haversineKm(sLat, sLng, dLat, dLng);
  if (directKm > maxKm) {
    throw outOfRangeError(maxKm);
  }

  if (directKm < 0.05) {
    return { distanceKm: 0, source: "direct" };
  }

  const cacheKey = `delivery:dist:${sLat.toFixed(4)},${sLng.toFixed(4)}:${dLat.toFixed(4)},${dLng.toFixed(4)}`;
  if (typeof cache.get === "function") {
    try {
      const cached = await cache.get(cacheKey);
      if (
        cached &&
        typeof cached === "object" &&
        Number.isFinite(Number(cached.distanceKm)) &&
        Number(cached.distanceKm) >= 0 &&
        Number(cached.distanceKm) <= 2000
      ) {
        const cachedKm = roundDistanceKm(Number(cached.distanceKm));
        if (cachedKm > maxKm) {
          throw outOfRangeError(maxKm);
        }
        return {
          distanceKm: cachedKm,
          source: cached.source === "road" ? "road" : "estimate",
        };
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
      // Cache read failure must not break distance pricing
    }
  }

  let result = null;
  if (process.env.NODE_ENV !== "test" && typeof fetch === "function") {
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${sLng},${sLat};${dLng},${dLat}?overview=false`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(OSRM_TIMEOUT_MS),
        headers: { Accept: "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        const meters = Number(data?.routes?.[0]?.distance);
        if (Number.isFinite(meters) && meters >= 0) {
          const roadKm = roundDistanceKm(meters / 1000);
          if (roadKm > maxKm) {
            throw outOfRangeError(maxKm);
          }
          result = { distanceKm: roadKm, source: "road" };
        }
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
      // Fallback to Haversine road factor when routing service is unreachable
    }
  }

  if (!result) {
    const estKm = roundDistanceKm(directKm * ROAD_DISTANCE_FALLBACK_FACTOR);
    if (estKm > maxKm) {
      throw outOfRangeError(maxKm);
    }
    result = {
      distanceKm: estKm,
      source: "estimate",
    };
  }

  if (typeof cache.set === "function") {
    try {
      const ttl =
        result.source === "road" ? ROUTE_CACHE_TTL_SECONDS : ESTIMATE_CACHE_TTL_SECONDS;
      await cache.set(cacheKey, result, ttl);
    } catch {
      // Ignore cache write errors
    }
  }

  return result;
}

function calculateDistanceDeliveryFee({
  subtotal,
  distanceKm,
  feePerKm,
  freeThreshold,
  freeMaxKm,
}) {
  const sub = Number(subtotal) || 0;
  const rate = Math.max(0, Math.round(Number(feePerKm) || 0));
  const km = Math.max(0, roundDistanceKm(Number(distanceKm) || 0));
  if (sub <= 0) return 0;
  if (isFreeDeliveryEligible({ subtotal: sub, distanceKm: km, freeThreshold, freeMaxKm })) {
    return 0;
  }
  return Math.round(km * rate);
}

module.exports = {
  DEFAULT_STORE_COORDS,
  DEFAULT_FEE_PER_KM,
  ROAD_DISTANCE_FALLBACK_FACTOR,
  MAX_DELIVERY_DISTANCE_KM,
  OSRM_TIMEOUT_MS,
  ROUTE_CACHE_TTL_SECONDS,
  ESTIMATE_CACHE_TTL_SECONDS,
  haversineKm,
  roundDistanceKm,
  parseStoreCoords,
  isFreeDeliveryEligible,
  calculateDeliveryDistanceKm,
  calculateDistanceDeliveryFee,
};
