const { createHash } = require("node:crypto");
const AppError = require("../../utils/appError");
const { validateProductVariants } = require("../../utils/schemas");
const { sanitizeDescriptionHtml } = require("./parsers");

const ARTICLE_SPACE = 36 ** 5;

function prepareProductVariants(input) {
  return validateProductVariants(input).map((variant) =>
    variant.description === undefined
      ? variant
      : { ...variant, description: sanitizeDescriptionHtml(variant.description) },
  );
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

module.exports = { assignVariantArticles, prepareProductVariants };
