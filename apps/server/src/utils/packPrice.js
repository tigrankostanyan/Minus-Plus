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
  const basePack = getDefaultPack({ unit: baseUnit, packOptions });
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
};
