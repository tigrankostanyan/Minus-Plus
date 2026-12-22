import type { CartItem, Product, StoredCartItem } from '~/types/shop'
import { getMaxPackQuantity } from '~/utils/format'
import { getEffectiveStock } from '~/utils/stockStorage'
import {
  getCartItemUnitPrice,
  getLineStockUnits,
  resolveEntryPack,
  type CartTotals,
} from '~/utils/cart/cartStock'

// Strip extra fields so only minimal cart entries reach localStorage.
export function toStoredCartEntries(entries: StoredCartItem[]): StoredCartItem[] {
  return entries.map((entry) => ({
    id: entry.id,
    quantity: entry.quantity,
    ...(entry.selectedPack ? { selectedPack: entry.selectedPack } : {}),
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
    const key = `${entry.id}::${pack}`
    map.set(key, (map.get(key) ?? 0) + entry.quantity)
  }
  return map
}

export function computeEffectiveCartLineQuantities(
  cart: CartItem[],
  stockOverrides: Record<string, number>,
): Map<string, number> {
  const effectiveByKey = new Map<string, number>()
  const remainingStockById = new Map<string, number>()

  for (const item of cart) {
    const pid = item.product.id
    const remaining = remainingStockById.has(pid)
      ? (remainingStockById.get(pid) ?? 0)
      : getEffectiveStock(pid, item.product.stock, stockOverrides)
    const effectiveQty =
      remaining <= 0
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
    remainingStockById.set(pid, Math.max(0, remaining - used))
    effectiveByKey.set(`${pid}::${item.selectedPack}`, effectiveQty)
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
      prevByKey.set(`${item.product.id}::${item.selectedPack}`, item)
    }
  }

  const items: CartItem[] = []
  for (const entry of entries) {
    const product = productCache.get(entry.id)
    if (!product) continue
    const selectedPack = resolveEntryPack(product, entry.selectedPack)
    const prev = prevByKey?.get(`${product.id}::${selectedPack}`)
    if (prev && prev.product === product && prev.quantity === entry.quantity) {
      items.push(prev)
    } else {
      items.push({
        product,
        quantity: entry.quantity,
        selectedPack,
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
  const remainingStockById = new Map<string, number>()

  for (const item of cart) {
    resolvedIds.add(item.product.id)
    const remaining = remainingStockById.has(item.product.id)
      ? (remainingStockById.get(item.product.id) ?? 0)
      : getEffectiveStock(item.product.id, item.product.stock, stockOverrides)
    if (remaining <= 0) continue
    const effectiveQty = Math.min(
      item.quantity,
      getMaxPackQuantity(remaining, item.product.unit, item.product.packOptions, item.selectedPack),
    )
    if (effectiveQty <= 0) continue
    remainingStockById.set(
      item.product.id,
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
