// Single source of truth for final selling price: expired discounts revert to oldPrice and active deals only lower the price.
function resolveRegularPrice(plain, now = Date.now()) {
  const rawPrice = Number(plain.price);
  const rawOldPrice =
    plain.oldPrice !== null && plain.oldPrice !== undefined ? Number(plain.oldPrice) : null;
  const endsAtMs = plain.discountEndsAt ? new Date(plain.discountEndsAt).getTime() : null;
  const expired = endsAtMs !== null && endsAtMs <= now;
  if (expired && rawOldPrice !== null && rawOldPrice > rawPrice) {
    return { price: Math.round(rawOldPrice), oldPrice: null, discountEndsAt: null };
  }
  const hasDiscount = rawOldPrice !== null && rawOldPrice > rawPrice;
  return {
    price: Math.round(rawPrice),
    oldPrice: rawOldPrice !== null ? Math.round(rawOldPrice) : null,
    discountEndsAt: hasDiscount && endsAtMs !== null ? new Date(endsAtMs).toISOString() : null,
  };
}

function isDealActive(deal, now = Date.now()) {
  if (!deal || !deal.isActive) return false;
  if (deal.endsAt && new Date(deal.endsAt).getTime() <= now) return false;
  const price = Number(deal.price);
  return Number.isFinite(price) && price > 0;
}

function pickBestActiveDeal(deals, now = Date.now()) {
  let best = null;
  for (const deal of Array.isArray(deals) ? deals : []) {
    if (!isDealActive(deal, now)) continue;
    if (!best || Number(deal.price) < Number(best.price)) best = deal;
  }
  return best;
}

function resolveSellingPrice(plain, deals, now = Date.now()) {
  const regular = resolveRegularPrice(plain, now);
  const deal = pickBestActiveDeal(deals, now);
  if (deal && Math.round(Number(deal.price)) < regular.price) {
    const dealPrice = Math.round(Number(deal.price));
    return {
      price: dealPrice,
      oldPrice: regular.oldPrice !== null && regular.oldPrice > dealPrice ? regular.oldPrice : regular.price,
      discountEndsAt: deal.endsAt ? new Date(deal.endsAt).toISOString() : regular.discountEndsAt,
      deal,
    };
  }
  return { ...regular, deal: deal || null };
}

// Selling attributes of one sellable unit (product or one of its variants).
// Inheritance rule: a variant with its own price is fully self-describing
// (its own unit, old price, SKU). A variant without a price inherits the
// product price only when it does not change the unit; otherwise it is
// unpriced (price 0) so it can never be bought at a wrong price.
function resolveSellableUnit(product, variant) {
  const base = {
    sku: product.sku,
    price: product.price,
    oldPrice: product.oldPrice,
    discountEndsAt: product.discountEndsAt,
    unit: product.unit,
    packOptions: product.packOptions,
    ownPrice: false,
  };
  if (!variant) return base;
  const unit = typeof variant.unit === "string" && variant.unit.trim() ? variant.unit.trim() : product.unit;
  const unitChanged = unit !== product.unit;
  const ownPrice = Number(variant.price) > 0;
  const sku = typeof variant.sku === "string" && variant.sku.trim() ? variant.sku.trim() : product.sku;
  if (ownPrice) {
    return {
      sku,
      price: Number(variant.price),
      oldPrice: variant.oldPrice ?? null,
      discountEndsAt: variant.discountEndsAt ?? null,
      unit,
      packOptions: unitChanged ? [unit] : product.packOptions,
      ownPrice: true,
    };
  }
  if (unitChanged) {
    return { sku, price: 0, oldPrice: null, discountEndsAt: null, unit, packOptions: [unit], ownPrice: false };
  }
  return { ...base, sku };
}

module.exports = { resolveSellableUnit, resolveRegularPrice, resolveSellingPrice, pickBestActiveDeal, isDealActive };
