/**
 * Single source of truth for the final selling price of a product.
 * Used by product serialization, the deals API and order creation so every
 * surface (home, catalog, search, product page, cart, checkout, admin) agrees.
 *
 * Rules:
 *  1. A regular discount (price < oldPrice) is dropped once discountEndsAt has passed,
 *     and the price reverts to oldPrice.
 *  2. An active "deal of the day" can only lower the price: final = min(regular, deal).
 *  3. All values are whole drams (rounded once, here).
 */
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

module.exports = { resolveRegularPrice, resolveSellingPrice, pickBestActiveDeal, isDealActive };
