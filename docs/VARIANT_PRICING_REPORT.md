# Variant pricing fix: report

## Root cause
A product variant only carried `label / color / stock / image`. Price, unit/pack options, old price and description were read from the *parent product* in the product page, cart, checkout payload and server pricing. A "4 kg" variant therefore used the 1 kg parent's price (850 ֏) and unit (1 kg). The server also charged the parent price, so the error reached the order form.

## Change (no DB migration, `variants` is a JSON column)
Variant gets optional `sku, price, oldPrice, discountEndsAt, unit, packOptions, description`.

Inheritance rule (identical on server `resolveSellableUnit` and web `getVariantProduct`):
- variant with its own `price` is self-describing (own unit, old price, SKU, description, image);
- variant without `price` and with the same unit inherits the product price (colour variants keep working);
- variant without `price` but with a different unit is **unpriced (0)**, so it can never be sold at a wrong price;
- product-level deals never apply to a variant that has its own price.

| Area | Files |
| --- | --- |
| Validation (names SKU/variant + field; duplicate SKU; `oldPrice > price`; `0` stock kept) | `apps/server/src/utils/schemas/product.js` |
| Published data (serializer) | `apps/server/src/services/product/serializers.js` |
| Server-side order pricing, stock per variant, SKU stored on order item | `apps/server/src/utils/pricing.js`, `services/order/checkoutPricing.js` |
| Product page, card, cart, totals, JSON-LD use the chosen variant | `apps/web/src/utils/cart/*`, `ProductPurchaseBox`, `ProductCard*`, `ProductCartControl`, `productJsonLd.ts` |
| Wishlist remembers the variant; old entries ask to choose | `store/wishlistVariants.ts`, `WishlistItemRow`, `toggleWishlist(product, variantId)` |
| Home promo links resolve to published category/subcategory (or are hidden) | `utils/promoTargets.ts`, `PromoBannersRow` |
| "Մաքրել" keeps category/subcategory; separate "Ամբողջ տեսականին" | `hooks/useShopSearch.ts`, `ShopControls` |
| Read-only audit (duplicate SKUs, broken links, incomplete variants) | `scripts/audit-catalog.mjs` (`node scripts/audit-catalog.mjs`) |

Existing server behaviour kept: `expectedUnitPrice` → 409 when price changed, idempotency keys, variant-level stock decrement in a transaction.

## Tests added
- `apps/server/tests/service.order.variantPricing.test.js` (11): variant charged own price; stale price → 409; zero-stock variant blocked; unknown variant rejected; inheritance rule; validation errors.
- `apps/web/tests/variantPricing.test.mjs` (6): price/unit/image carried into cart; two sizes = two lines, same size merges; zero stock; per-variant cap; unpriced variant.

Results: web 89/89 pass, typecheck clean, server variant suite 11/11. In this sandbox 4 server suites (`app.smoke`, `e2e.orders`, `integration.api`, `security.phase2.middleware`) fail with `connect EPERM` (they open local sockets); they were not run successfully here.

## NOT done / needs you
1. **Data is not changed.** The 3 broken grouped products (Top 3in1, HOBO, Orchid) still need per-variant `sku/price/unit` (and ABC «Կիտրոն» a variant `description`) entered via admin/import from the vendor price list. Until then a size variant with a different unit and no price is shown as «Անհասանելի է», not at the wrong price. Run `npm run audit:catalog`-style report (`node scripts/audit-catalog.mjs`) against the real DB first.
2. Admin product form has no inputs for the new variant fields yet (separate admin work); API accepts them.
3. Whether the separate cards (`pm-7527348`, …) and grouped variants are the same sellable unit must be confirmed with the vendor; then link them to one SKU.
4. «Սննդամթերք» (0 products) and the «Հյութեր և թեյ» / «Թարմ միրգ» hero/promo targets are data issues: the code now hides unresolved targets, but the correct targets must be set in admin.
5. Not verified: live site, new-product end-to-end path, search index/cache timing, concurrent last-item order, mobile 390 px / Safari / iPhone. Wishlist variant choice is stored per device (localStorage), not synced to the server.
6. Not deployed; no staging URL exists.
