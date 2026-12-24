const { createHash } = require("node:crypto");
const AppError = require("../../utils/appError");
const { parsePackMeasure } = require("../../utils/packPrice");
const { validateProductVariants } = require("../../utils/schemas");
const { sanitizeDescriptionHtml } = require("./parsers");

const ARTICLE_SPACE = 36 ** 5;

function measuresEqual(a, b) {
  return (
    a.value > 0 &&
    b.value > 0 &&
    a.unitGroup === b.unitGroup &&
    Math.abs(a.value - b.value) <= 1e-6
  );
}

// Block variants whose size/weight differs from the product (or across variants)
// from saving without their own positive price and unit.
function assertVariantSizePricing(variants, productUnit) {
  if (!Array.isArray(variants) || variants.length === 0) return;
  const cleanBaseUnit = String(productUnit || "").trim();
  const baseMeasure = parsePackMeasure(cleanBaseUnit);

  const distinctMeasures = new Set();
  for (const v of variants) {
    const m = parsePackMeasure(v.unit || v.label || "");
    if (m.value > 0 && m.unitGroup !== "other") {
      distinctMeasures.add(`${m.unitGroup}:${Math.round(m.value * 1000)}`);
    }
  }
  const hasMultipleVariantMeasures = distinctMeasures.size >= 2;

  for (const v of variants) {
    const hasOwnPrice = Number.isInteger(v.price) && v.price > 0;
    const cleanVarUnit = typeof v.unit === "string" ? v.unit.trim() : "";

    if (cleanVarUnit) {
      const varUnitMeasure = parsePackMeasure(cleanVarUnit);
      const unitDiffers =
        cleanBaseUnit &&
        cleanVarUnit.toLowerCase() !== cleanBaseUnit.toLowerCase() &&
        !measuresEqual(varUnitMeasure, baseMeasure);
      if (unitDiffers && !hasOwnPrice) {
        throw new AppError(
          `«${v.label}» տարբերակի միավորը տարբերվում է հիմնականից՝ պարտադիր լրացրեք տարբերակի գինը`,
          400,
        );
      }
    }

    const labelMeasure = parsePackMeasure(v.label || "");
    if (labelMeasure.value > 0 && labelMeasure.unitGroup !== "other") {
      const differsFromBase =
        baseMeasure.value > 0 &&
        baseMeasure.unitGroup !== "other" &&
        !measuresEqual(labelMeasure, baseMeasure);
      if (differsFromBase || (hasMultipleVariantMeasures && baseMeasure.value === 0)) {
        if (!hasOwnPrice || !cleanVarUnit) {
          throw new AppError(
            `«${v.label}» տարբերակն ունի այլ չափ/քաշ՝ պարտադիր լրացրեք տարբերակի գինը և միավորը`,
            400,
          );
        }
      }
    }
  }
}

function prepareProductVariants(input, productUnit) {
  const variants = validateProductVariants(input).map((variant) =>
    variant.description === undefined
      ? variant
      : { ...variant, description: sanitizeDescriptionHtml(variant.description) },
  );
  if (productUnit !== undefined) {
    assertVariantSizePricing(variants, productUnit);
  }
  return variants;
}

function assignVariantArticles(product, variants) {
  const previous = Array.isArray(product.variants) ? product.variants : [];
  const previousArticles = new Map(
    previous
      .filter((variant) => typeof variant?.sku === "string" && variant.sku.trim())
      .map((variant) => [variant.id, variant.sku.trim()]),
  );
  const assigned = variants.map((variant) => ({
    ...variant,
    sku: variant.sku || previousArticles.get(variant.id),
  }));
  const used = new Set();
  for (const variant of assigned) {
    if (!variant.sku) continue;
    const key = variant.sku.toLowerCase();
    if (used.has(key)) {
      throw new AppError(`«${variant.label}» տարբերակի արտիկուլը կրկնվում է (${variant.sku})`, 400);
    }
    used.add(key);
  }

  // Reserve recently removed codes too. The immutable product ID gives each
  // product a separate namespace, even if its name or product SKU changes.
  for (const article of previousArticles.values()) used.add(article.toLowerCase());
  if (product.sku) used.add(product.sku.toLowerCase());
  const prefix = `V${Number(product.id).toString(36).toUpperCase()}-`;

  return assigned.map((variant) => {
    if (variant.sku) return variant;
    const start = createHash("sha256").update(variant.id).digest().readUInt32BE(0);
    let candidate = start % ARTICLE_SPACE;
    let sku;
    do {
      sku = prefix + candidate.toString(36).toUpperCase().padStart(5, "0");
      candidate = (candidate + 1) % ARTICLE_SPACE;
    } while (used.has(sku.toLowerCase()));
    used.add(sku.toLowerCase());
    return { ...variant, sku };
  });
}

module.exports = {
  assignVariantArticles,
  assertVariantSizePricing,
  prepareProductVariants,
};
