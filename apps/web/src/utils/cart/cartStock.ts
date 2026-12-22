import type { CartItem, Product, StoredCartItem } from '~/types/shop'
import { getDefaultPack, getMaxPackQuantity, getPackPrice, getPackStockUnits } from '~/utils/format'
import { getEffectiveStock } from '~/utils/stockStorage'

export { getDefaultPack }

export const MAX_CART_LINES = 100

export interface AddProductResult {
  nextEntries: StoredCartItem[]
  status: 'out-of-stock' | 'at-cap' | 'clamped' | 'added' | 'cart-full'
  liveStock: number
  addedQty: number
  pack: string
}

export interface CartTotals {
  cartCount: number
  cartSubtotal: number
  deliveryFee: number
  cartTotal: number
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

export function getStoredCartStockUnits(entries: StoredCartItem[], product: Product): number {
  let total = 0
  for (const entry of entries) {
    if (entry.id !== product.id) continue
    total += getLineStockUnits(product, resolveEntryPack(product, entry.selectedPack), entry.quantity)
  }
  return total
}

export function matchesCartEntry(
  entry: StoredCartItem,
  productId: string,
  selectedPack?: string,
  defaultPack?: string,
): boolean {
  if (entry.id !== productId) return false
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
): number {
  if (!Number.isFinite(liveStock) || liveStock <= 0) return 0
  const defaultPack = getDefaultPack(product)
  const pack = resolveEntryPack(product, selectedPack)
  const idx = entries.findIndex((entry) => matchesCartEntry(entry, product.id, pack, defaultPack))
  const existingQty = idx === -1 ? 0 : entries[idx].quantity
  const otherEntriesUnits =
    idx === -1
      ? getStoredCartStockUnits(entries, product)
      : getStoredCartStockUnits(
          entries.filter((_, i) => i !== idx),
          product,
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
    const cur = getEffectiveStock(item.product.id, item.product.stock, next)
    if (cur > 0) {
      next[item.product.id] = Math.max(
        0,
        cur - getLineStockUnits(item.product, item.selectedPack, item.quantity),
      )
    }
  }
  return next
}
