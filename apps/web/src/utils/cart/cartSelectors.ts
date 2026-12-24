import type { CartItem, Product, StoredCartItem } from '~/types/shop'
import { getMaxPackQuantity } from '~/utils/format'
import { getEffectiveStock } from '~/utils/stockStorage'
import {
  getCartItemUnitPrice,
  getCartLineKey,
  getLineStockUnits,
  getVariantStockKey,
  getVariantProduct,
  hasOrderableProductPrice,
  resolveEntryPack,
  resolveProductVariant,
  type CartTotals,
} from '~/utils/cart/cartStock'

// Strip extra fields so only minimal cart entries reach localStorage.
export function toStoredCartEntries(entries: StoredCartItem[]): StoredCartItem[] {
  return entries.map((entry) => ({
    id: entry.id,
    quantity: entry.quantity,
    ...(entry.selectedPack ? { selectedPack: entry.selectedPack } : {}),
    ...(entry.variantId ? { variantId: entry.variantId } : {}),
  }))
}

export function buildStoredCartQuantityMap(entries: StoredCartItem[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const entry of entries) {
    map.set(entry.id, (map.get(entry.id) ?? 0) + entry.quantity)
  }
  return map
}

export function buildStoredCartPackQuantityMap(
  entries: StoredCartItem[],
  productCache: ReadonlyMap<string, Product>,
): Map<string, number> {
  const map = new Map<string, number>()
  for (const entry of entries) {
    const product = productCache.get(entry.id)
    const pack = product ? resolveEntryPack(product, entry.selectedPack) : (entry.selectedPack?.trim() ?? '')
    const variant = product ? resolveProductVariant(product, entry.variantId) : undefined
    const key = getCartLineKey(entry.id, pack, variant?.id ?? entry.variantId)
    map.set(key, (map.get(key) ?? 0) + entry.quantity)
  }
  return map
}

export function computeEffectiveCartLineQuantities(
  cart: CartItem[],
  stockOverrides: Record<string, number>,
): Map<string, number> {
  const effectiveByKey = new Map<string, number>()
  const remainingStockByKey = new Map<string, number>()

  for (const item of cart) {
    const pid = item.product.id
    const stockKey = getVariantStockKey(pid, item.variantId)
    const baseStock = item.variant ? item.variant.stock : item.product.stock
    const remaining = remainingStockByKey.has(stockKey)
      ? (remainingStockByKey.get(stockKey) ?? 0)
      : getEffectiveStock(stockKey, baseStock, stockOverrides)
    const effectiveQty =
      remaining <= 0 || !hasOrderableProductPrice(item.product, item.selectedPack)
        ? 0
        : Math.min(
            item.quantity,
            getMaxPackQuantity(
              remaining,
              item.product.unit,
              item.product.packOptions,
              item.selectedPack,
            ),
          )
    const used = effectiveQty > 0 ? getLineStockUnits(item.product, item.selectedPack, effectiveQty) : 0
    remainingStockByKey.set(stockKey, Math.max(0, remaining - used))
    effectiveByKey.set(getCartLineKey(pid, item.selectedPack, item.variantId), effectiveQty)
  }

  return effectiveByKey
}

export function resolveCartItems(
  entries: StoredCartItem[],
  productCache: ReadonlyMap<string, Product>,
  prevCart?: CartItem[],
): CartItem[] {
  let prevByKey: Map<string, CartItem> | null = null
  if (prevCart && prevCart.length > 0) {
    prevByKey = new Map()
    for (const item of prevCart) {
      prevByKey.set(getCartLineKey(item.product.id, item.selectedPack, item.variantId), item)
    }
  }

  const items: CartItem[] = []
  for (const entry of entries) {
    const product = productCache.get(entry.id)
    if (!product) continue
    const variant = resolveProductVariant(product, entry.variantId)
    const selectedPack = resolveEntryPack(getVariantProduct(product, variant), entry.selectedPack)
    const variantId = variant?.id ?? entry.variantId
    const key = getCartLineKey(product.id, selectedPack, variantId)
    const prev = prevByKey?.get(key)
    if (
      prev &&
      prev.product === getVariantProduct(product, variant) &&
      prev.quantity === entry.quantity &&
      prev.variantId === variantId &&
      prev.variant === variant
    ) {
      items.push(prev)
    } else {
      items.push({
        product: getVariantProduct(product, variant),
        quantity: entry.quantity,
        selectedPack,
        ...(variantId ? { variantId } : {}),
        ...(variant ? { variant } : {}),
      })
    }
  }
  return items
}

export function computeCartTotals(
  cart: CartItem[],
  stockOverrides: Record<string, number>,
  freeDeliveryThreshold = 0,
  deliveryFeeAmount = 0,
  pendingEntries?: StoredCartItem[],
): CartTotals {
  let cartCount = 0
  let cartSubtotal = 0
  const resolvedIds = new Set<string>()
  const remainingStockByKey = new Map<string, number>()

  for (const item of cart) {
    resolvedIds.add(item.product.id)
    if (!hasOrderableProductPrice(item.product, item.selectedPack)) continue
    const stockKey = getVariantStockKey(item.product.id, item.variantId)
    const baseStock = item.variant ? item.variant.stock : item.product.stock
    const remaining = remainingStockByKey.has(stockKey)
      ? (remainingStockByKey.get(stockKey) ?? 0)
      : getEffectiveStock(stockKey, baseStock, stockOverrides)
    if (remaining <= 0) continue
    const effectiveQty = Math.min(
      item.quantity,
      getMaxPackQuantity(remaining, item.product.unit, item.product.packOptions, item.selectedPack),
    )
    if (effectiveQty <= 0) continue
    remainingStockByKey.set(
      stockKey,
      Math.max(0, remaining - getLineStockUnits(item.product, item.selectedPack, effectiveQty)),
    )
    cartCount += effectiveQty
    cartSubtotal += getCartItemUnitPrice(item) * effectiveQty
  }

  if (pendingEntries) {
    for (const entry of pendingEntries) {
      if (!resolvedIds.has(entry.id)) {
        cartCount += entry.quantity
      }
    }
  }

  const deliveryFee =
    cartSubtotal === 0 ||
    freeDeliveryThreshold <= 0 ||
    cartSubtotal >= freeDeliveryThreshold
      ? 0
      : deliveryFeeAmount
  const cartTotal = Math.max(0, cartSubtotal + deliveryFee)

  return {
    cartCount,
    cartSubtotal,
    deliveryFee,
    cartTotal,
  }
}
