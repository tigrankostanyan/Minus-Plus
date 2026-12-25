import type { CartItem, Product, ProductVariant, StoredCartItem } from '~/types/shop'
import { getDefaultPack, getMaxPackQuantity, getPackPrice, getPackStockUnits } from '~/utils/format'
import { getEffectiveStock } from '~/utils/stockStorage'

export { getDefaultPack }

export const MAX_CART_LINES = 100

export interface AddProductResult {
  nextEntries: StoredCartItem[]
  status: 'out-of-stock' | 'invalid-price' | 'at-cap' | 'clamped' | 'added' | 'cart-full'
  liveStock: number
  addedQty: number
  pack: string
  variant?: ProductVariant
}

export interface CartTotals {
  cartCount: number
  cartSubtotal: number
  deliveryFee: number
  cartTotal: number
}

export function resolveProductVariant(
  product: Product,
  variantId?: string,
): ProductVariant | undefined {
  const variants = product.variants
  if (!Array.isArray(variants) || variants.length === 0) return undefined
  if (variantId) {
    const exact = variants.find((v) => v.id === variantId)
    if (exact) return exact
  }
  return variants.find((v) => v.stock > 0) ?? variants[0]
}

const variantProductCache = new WeakMap<Product, Map<string, Product>>()

/**
 * The sellable unit for a chosen variant, shaped as a Product so every price/unit/pack helper
 * works unchanged. Rule: a variant with its own price is self-describing (own unit, old price,
 * description, image). A variant without a price inherits the product price only when it does not
 * change the unit; otherwise it is unpriced (price 0) and cannot be bought at a wrong price.
 * The product id is never changed, so cart keys and stock keys stay stable.
 */
export function getVariantProduct(product: Product, variant?: ProductVariant): Product {
  if (!variant) return product
  const hasOwn =
    isOrderablePrice(variant.price) ||
    Boolean(variant.name?.trim()) ||
    Boolean(variant.unit?.trim()) ||
    Boolean(variant.description?.trim())
  if (!hasOwn) return product
  let perProduct = variantProductCache.get(product)
  if (!perProduct) {
    perProduct = new Map()
    variantProductCache.set(product, perProduct)
  }
  const cacheKey = JSON.stringify([variant.id, variant.name, variant.price, variant.oldPrice, variant.unit, variant.packOptions, variant.description, variant.discountEndsAt])
  const cached = perProduct.get(cacheKey)
  if (cached) return cached

  const unit = variant.unit?.trim() || product.unit
  const unitChanged = unit !== product.unit
  const ownPrice = isOrderablePrice(variant.price)
  const price = ownPrice ? (variant.price as number) : unitChanged ? 0 : product.price
  const oldPrice = ownPrice
    ? variant.oldPrice && variant.oldPrice > price
      ? variant.oldPrice
      : undefined
    : unitChanged
      ? undefined
      : product.oldPrice
  const packOptions =
    variant.packOptions && variant.packOptions.length > 0
      ? variant.packOptions
      : unitChanged
        ? [unit]
        : product.packOptions
  const next: Product = {
    ...product,
    name: variant.name?.trim() ? variant.name.trim() : product.name,
    price,
    oldPrice,
    discountEndsAt: ownPrice ? (variant.discountEndsAt ?? null) : product.discountEndsAt,
    unit,
    packOptions,
    stock: variant.stock,
    description: variant.description?.trim() ? variant.description : product.description,
    ...(variant.image ? { image: variant.image } : {}),
  }
  perProduct.set(cacheKey, next)
  return next
}

export function getCartLineKey(
  productId: string,
  selectedPack: string,
  variantId?: string,
): string {
  return variantId ? `${productId}::${selectedPack}::${variantId}` : `${productId}::${selectedPack}`
}

export function getVariantStockKey(productId: string, variantId?: string): string {
  return variantId ? `${productId}::${variantId}` : productId
}

export function getEffectiveVariantStock(
  product: Product,
  stockOverrides: Record<string, number>,
  variantId?: string,
): number {
  const variant = resolveProductVariant(product, variantId)
  if (variant) {
    return getEffectiveStock(getVariantStockKey(product.id, variant.id), variant.stock, stockOverrides)
  }
  return getEffectiveStock(product.id, product.stock, stockOverrides)
}

export function isOrderablePrice(price: unknown): boolean {
  return typeof price === 'number' && Number.isFinite(price) && price > 0
}

export function hasOrderableProductPrice(product: Product, selectedPack?: string): boolean {
  if (!isOrderablePrice(product.price)) return false
  const pack = resolveEntryPack(product, selectedPack)
  const unitPrice = getPackPrice(product.price, product.unit, product.packOptions, pack)
  return isOrderablePrice(unitPrice)
}

export function getCartItemUnitPrice(item: CartItem): number {
  return getPackPrice(
    item.product.price,
    item.product.unit,
    item.product.packOptions,
    item.selectedPack,
  )
}

export function resolveEntryPack(product: Product, selectedPack?: string): string {
  const clean = typeof selectedPack === 'string' ? selectedPack.trim() : ''
  if (clean && product.packOptions.includes(clean)) {
    return clean
  }
  return getDefaultPack(product)
}

export function getLineStockUnits(product: Product, pack: string, quantity: number): number {
  return getPackStockUnits(quantity, product.unit, product.packOptions, pack)
}

export function getStoredCartStockUnits(
  entries: StoredCartItem[],
  product: Product,
  variantId?: string,
): number {
  const resolvedVariant = resolveProductVariant(product, variantId)
  let total = 0
  for (const entry of entries) {
    if (entry.id !== product.id) continue
    if (resolvedVariant) {
      const entryVariant = resolveProductVariant(product, entry.variantId)
      if (entryVariant?.id !== resolvedVariant.id) continue
    }
    const sellable = getVariantProduct(product, resolvedVariant)
    total += getLineStockUnits(sellable, resolveEntryPack(sellable, entry.selectedPack), entry.quantity)
  }
  return total
}

export function matchesCartEntry(
  entry: StoredCartItem,
  productId: string,
  selectedPack?: string,
  defaultPack?: string,
  variantId?: string,
): boolean {
  if (entry.id !== productId) return false
  if (variantId !== undefined && (entry.variantId || '') !== (variantId || '')) {
    return false
  }
  if (selectedPack === undefined) return true
  const entryPack = entry.selectedPack || defaultPack || ''
  return entryPack === selectedPack
}

export function getStoredCartQuantity(entries: StoredCartItem[], productId: string): number {
  return entries.reduce((sum, entry) => (entry.id === productId ? sum + entry.quantity : sum), 0)
}

export function getMaxAddablePackQuantity(
  entries: StoredCartItem[],
  product: Product,
  liveStock: number,
  selectedPack?: string,
  variantId?: string,
): number {
  if (!Number.isFinite(liveStock) || liveStock <= 0) return 0
  const resolvedVariant = resolveProductVariant(product, variantId)
  const rawProduct = product
  product = getVariantProduct(product, resolvedVariant)
  if (!hasOrderableProductPrice(product, selectedPack)) return 0
  const defaultPack = getDefaultPack(product)
  const pack = resolveEntryPack(product, selectedPack)
  const effVariantId = resolvedVariant?.id
  const idx = entries.findIndex((entry) =>
    matchesCartEntry(entry, product.id, pack, defaultPack, effVariantId),
  )
  const existingQty = idx === -1 ? 0 : entries[idx].quantity
  const otherEntriesUnits =
    idx === -1
      ? getStoredCartStockUnits(entries, rawProduct, effVariantId)
      : getStoredCartStockUnits(
          entries.filter((_, i) => i !== idx),
          rawProduct,
          effVariantId,
        )
  const maxTotalForPack = getMaxPackQuantity(
    Math.max(0, liveStock - otherEntriesUnits),
    product.unit,
    product.packOptions,
    pack,
  )
  return Math.max(0, maxTotalForPack - existingQty)
}

export function deductStockFromCart(
  cart: CartItem[],
  stockOverrides: Record<string, number>,
): Record<string, number> {
  const next = { ...stockOverrides }
  for (const item of cart) {
    const stockKey = getVariantStockKey(item.product.id, item.variantId)
    const baseStock = item.variant ? item.variant.stock : item.product.stock
    const cur = getEffectiveStock(stockKey, baseStock, next)
    if (cur > 0) {
      next[stockKey] = Math.max(
        0,
        cur - getLineStockUnits(item.product, item.selectedPack, item.quantity),
      )
    }
  }
  return next
}
