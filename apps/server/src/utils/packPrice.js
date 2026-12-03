function parsePackMeasure(label) {
  if (typeof label !== "string") return { value: 0, unitGroup: "other" };
  const match = label.trim().match(/(\d+(?:[.,]\d+)?)\s*(կգ|գ|մլ|լ|հատ)/i);
  if (!match) return { value: 0, unitGroup: "other" };

  const rawValue = Number.parseFloat(match[1].replace(",", "."));
  if (!Number.isFinite(rawValue) || rawValue <= 0) {
    return { value: 0, unitGroup: "other" };
  }

  const unit = match[2].toLowerCase();
  if (unit === "կգ") return { value: rawValue * 1000, unitGroup: "mass" };
  if (unit === "գ") return { value: rawValue, unitGroup: "mass" };
  if (unit === "լ") return { value: rawValue * 1000, unitGroup: "vol" };
  if (unit === "մլ") return { value: rawValue, unitGroup: "vol" };
  if (unit === "հատ") return { value: rawValue, unitGroup: "count" };

  return { value: 0, unitGroup: "other" };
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
  getDefaultPack,
  getPackMultiplier,
  getPackStockUnits,
  getPackPrice,
};
