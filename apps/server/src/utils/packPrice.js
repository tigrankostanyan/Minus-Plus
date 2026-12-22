const PACK_MEASURE_RE =
  /(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(կգ|գլան|գ|մլ|մ|լ|հատ|կապ|փաթեթ)(?![\p{L}\d])/iu;

function parsePackMeasure(label) {
  if (typeof label !== "string") return { value: 0, unitGroup: "other" };
  const match = label.trim().match(PACK_MEASURE_RE);
  if (!match) return { value: 0, unitGroup: "other" };

  const multiplier = match[1] ? Number.parseInt(match[1], 10) : 1;
  const rawValue = Number.parseFloat(match[2].replace(",", "."));
  if (
    !Number.isFinite(multiplier) ||
    multiplier <= 0 ||
    !Number.isFinite(rawValue) ||
    rawValue <= 0
  ) {
    return { value: 0, unitGroup: "other" };
  }

  const total = multiplier * rawValue;
  const unit = match[3].toLowerCase();
  if (unit === "կգ") return { value: total * 1000, unitGroup: "mass" };
  if (unit === "գ") return { value: total, unitGroup: "mass" };
  if (unit === "լ") return { value: total * 1000, unitGroup: "vol" };
  if (unit === "մլ") return { value: total, unitGroup: "vol" };
  if (unit === "հատ") return { value: total, unitGroup: "count" };
  if (unit === "գլան") return { value: total, unitGroup: "roll" };
  if (unit === "մ") return { value: total, unitGroup: "length" };
  if (unit === "կապ") return { value: total, unitGroup: "bunch" };
  if (unit === "փաթեթ") return { value: total, unitGroup: "packet" };

  return { value: 0, unitGroup: "other" };
}

function getNormalizedTrailingUnit(label) {
  const match = String(label || "")
    .trim()
    .match(/^\d+(?:[.,]\d+)?\s*(.+)$/u);
  return match ? match[1].trim().toLowerCase() : "";
}

function arePacksCompatible(baseUnit, candidatePack) {
  const cleanBase = String(baseUnit || "").trim();
  const cleanCandidate = String(candidatePack || "").trim();
  if (!cleanCandidate) return false;
  if (!cleanBase || cleanCandidate === cleanBase) return true;

  const baseMeasure = parsePackMeasure(cleanBase);
  const candidateMeasure = parsePackMeasure(cleanCandidate);

  if (baseMeasure.unitGroup !== "other") {
    return (
      candidateMeasure.value > 0 &&
      candidateMeasure.unitGroup === baseMeasure.unitGroup
    );
  }

  const baseTrailing = getNormalizedTrailingUnit(cleanBase);
  const candidateTrailing = getNormalizedTrailingUnit(cleanCandidate);
  return Boolean(baseTrailing && candidateTrailing && baseTrailing === candidateTrailing);
}

function filterCompatiblePackOptions(baseUnit, packOptions) {
  const cleanBase = String(baseUnit || "").trim();
  const list = Array.isArray(packOptions) ? packOptions : [];
  const seen = new Set();
  const result = [];

  for (const raw of list) {
    const clean = typeof raw === "string" ? raw.trim() : "";
    if (!clean || seen.has(clean)) continue;
    if (!cleanBase || arePacksCompatible(cleanBase, clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }

  if (cleanBase && !seen.has(cleanBase)) {
    result.unshift(cleanBase);
  }

  return result;
}

function getDefaultPack(product) {
  const options = Array.isArray(product?.packOptions) ? product.packOptions : [];
  const unit = String(product?.unit || "");
  const matched = options.find(
    (pack) => pack === unit || unit.startsWith(`${pack} `),
  );
  return matched || options[0] || unit;
}

function getPackMultiplier(baseUnit, packOptions, selectedPack) {
  const cleanBase = String(baseUnit || "").trim();
  const basePack =
    cleanBase && parsePackMeasure(cleanBase).value > 0
      ? cleanBase
      : getDefaultPack({ unit: cleanBase, packOptions });
  if (!selectedPack || selectedPack === basePack) return 1;

  const baseMeasure = parsePackMeasure(basePack);
  const targetMeasure = parsePackMeasure(selectedPack);

  if (
    baseMeasure.value > 0 &&
    targetMeasure.value > 0 &&
    baseMeasure.unitGroup !== "other" &&
    baseMeasure.unitGroup === targetMeasure.unitGroup
  ) {
    return targetMeasure.value / baseMeasure.value;
  }

  return 1;
}

function parsePackOptionsValue(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function computeLegacyOrderItemStockUnits(item, product) {
  if (!item || typeof item !== "object") return 0;
  if (item.stockUnits !== null && item.stockUnits !== undefined && item.stockUnits !== "") {
    const storedUnits = Number(item.stockUnits);
    if (Number.isInteger(storedUnits) && storedUnits > 0) {
      return storedUnits;
    }
  }
  const qty = Number(item.quantity);
  if (!Number.isFinite(qty) || qty <= 0) return 0;

  if (product && (product.unit !== undefined || product.packOptions !== undefined)) {
    const parsedPackOptions = parsePackOptionsValue(product.packOptions);
    const compatiblePacks = filterCompatiblePackOptions(product.unit, parsedPackOptions);
    return getPackStockUnits(qty, product.unit, compatiblePacks, item.selectedPack);
  }

  return Math.max(1, Math.round(qty));
}

/**
 * BUG-11: classify a legacy (pre-stockUnits) order item.
 * Returns { units, status, reason } where status is "verified" when the current product
 * definition provably matches what existed at order time, otherwise "needs_review"
 * (units is then only an estimate and must be confirmed manually).
 *
 * Historical evidence used: product.updatedAt <= item.createdAt means the product (unit /
 * packOptions) was not edited after the order, so current packaging is the original one.
 * If the product was edited later, we additionally require the selected pack to still
 * resolve and the stored unitPrice to equal the current pack price.
 */
function classifyLegacyOrderItemStockUnits(item, product) {
  const units = computeLegacyOrderItemStockUnits({ ...item, stockUnits: null }, product);
  if (!(units > 0)) return { units: 0, status: "needs_review", reason: "invalid_quantity" };
  if (!product || (product.unit === undefined && product.packOptions === undefined)) {
    return { units, status: "needs_review", reason: "product_missing" };
  }
  const ts = (v) => (v ? new Date(v).getTime() : NaN);
  const productUpdated = ts(product.updatedAt);
  const itemCreated = ts(item.createdAt);
  if (Number.isFinite(productUpdated) && Number.isFinite(itemCreated) && productUpdated <= itemCreated) {
    return { units, status: "verified", reason: "product_unchanged_since_order" };
  }
  const packs = filterCompatiblePackOptions(product.unit, parsePackOptionsValue(product.packOptions));
  const selected = String(item.selectedPack || "").trim();
  if (selected && !packs.includes(selected)) {
    return { units, status: "needs_review", reason: "selected_pack_not_in_current_options" };
  }
  if (Number.isFinite(Number(product.price)) && Number.isFinite(Number(item.unitPrice))) {
    const expected = getPackPrice(Number(product.price), product.unit, packs, selected);
    if (expected === Number(item.unitPrice)) {
      return { units, status: "verified", reason: "price_consistent" };
    }
    return { units, status: "needs_review", reason: "price_mismatch_product_changed" };
  }
  return { units, status: "needs_review", reason: "no_historical_evidence" };
}

function getPackStockUnits(quantity, baseUnit, packOptions, selectedPack) {
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) return 0;
  const ratio = getPackMultiplier(baseUnit, packOptions, selectedPack);
  // Product.stock is stored as INTEGER base units; rounding up prevents overselling
  // fractional packs, and reusing this helper on restore guarantees round-trip symmetry.
  return Math.max(1, Math.ceil(qty * ratio - 1e-9));
}

function getPackPrice(basePrice, baseUnit, packOptions, selectedPack) {
  const ratio = getPackMultiplier(baseUnit, packOptions, selectedPack);
  if (ratio === 1) return basePrice;
  return Math.max(10, Math.round((basePrice * ratio) / 10) * 10);
}

module.exports = {
  parsePackMeasure,
  arePacksCompatible,
  filterCompatiblePackOptions,
  getDefaultPack,
  getPackMultiplier,
  getPackStockUnits,
  getPackPrice,
  computeLegacyOrderItemStockUnits,
  classifyLegacyOrderItemStockUnits,
};
