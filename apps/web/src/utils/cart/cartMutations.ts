import type { Product, StoredCartItem } from '~/types/shop'
import { getDefaultPack, getMaxPackQuantity } from '~/utils/format'
import { getEffectiveStock } from '~/utils/stockStorage'
import { toStoredCartEntries } from '~/utils/cart/cartSelectors'
import {
  MAX_CART_LINES,
  getLineStockUnits,
  getMaxAddablePackQuantity,
  getStoredCartStockUnits,
  matchesCartEntry,
  resolveEntryPack,
  type AddProductResult,
} from '~/utils/cart/cartStock'

export function addProductToStoredCart(
  entries: StoredCartItem[],
  product: Product,
  quantity: number,
  stockOverrides: Record<string, number>,
  selectedPack?: string,
): AddProductResult {
  const defaultPack = getDefaultPack(product)
  const pack = resolveEntryPack(product, selectedPack)
  const liveStock = getEffectiveStock(product.id, product.stock, stockOverrides)
  if (liveStock <= 0) {
    return { nextEntries: entries, status: 'out-of-stock', liveStock, addedQty: 0, pack }
  }

  const normalizedQty = Math.max(1, Math.floor(quantity))
  const available = getMaxAddablePackQuantity(entries, product, liveStock, pack)
  if (available <= 0) {
    return { nextEntries: entries, status: 'at-cap', liveStock, addedQty: 0, pack }
  }

  const idx = entries.findIndex((entry) => matchesCartEntry(entry, product.id, pack, defaultPack))
  const addQty = Math.min(normalizedQty, available)
  if (idx === -1 && entries.length >= MAX_CART_LINES) {
    return { nextEntries: entries, status: 'cart-full', liveStock, addedQty: 0, pack }
  }
  const nextEntries =
    idx === -1
      ? [...entries, { id: product.id, quantity: addQty, selectedPack: pack }]
      : entries.map((entry, i) =>
          i === idx
            ? { id: entry.id, quantity: entry.quantity + addQty, selectedPack: pack }
            : entry,
        )

  return {
    nextEntries,
    status: normalizedQty > available ? 'clamped' : 'added',
    liveStock,
    addedQty: addQty,
    pack,
  }
}

export function addMultipleProductsToStoredCart(
  entries: StoredCartItem[],
  products: Product[],
  stockOverrides: Record<string, number>,
): { nextEntries: StoredCartItem[]; addedCount: number } {
  let addedCount = 0
  const nextEntries = toStoredCartEntries(entries)
  const totalByProductId = new Map<string, number>()
  for (const product of products) {
    totalByProductId.set(product.id, getStoredCartStockUnits(nextEntries, product))
  }
  const indexByPackKey = new Map<string, number>()

  for (let i = 0; i < nextEntries.length; i++) {
    const e = nextEntries[i]
    indexByPackKey.set(`${e.id}::${e.selectedPack ?? ''}`, i)
  }

  for (const product of products) {
    const liveStock = getEffectiveStock(product.id, product.stock, stockOverrides)
    if (liveStock <= 0) continue

    const currentQty = totalByProductId.get(product.id) ?? 0
    if (currentQty >= liveStock) continue

    const defaultPack = getDefaultPack(product)
    let idx = indexByPackKey.get(`${product.id}::${defaultPack}`)
    if (idx === undefined) {
      idx = indexByPackKey.get(`${product.id}::`)
    }
    if (idx === undefined) {
      if (nextEntries.length >= MAX_CART_LINES) continue
      const newIdx = nextEntries.length
      nextEntries.push({ id: product.id, quantity: 1, selectedPack: defaultPack })
      indexByPackKey.set(`${product.id}::${defaultPack}`, newIdx)
    } else {
      nextEntries[idx] = {
        ...nextEntries[idx],
        quantity: nextEntries[idx].quantity + 1,
        selectedPack: defaultPack,
      }
      indexByPackKey.set(`${product.id}::${defaultPack}`, idx)
    }
    totalByProductId.set(product.id, currentQty + 1)
    addedCount += 1
  }

  return addedCount > 0 ? { nextEntries, addedCount } : { nextEntries: entries, addedCount: 0 }
}

export function removeProductFromStoredCart(
  entries: StoredCartItem[],
  productId: string,
  selectedPack?: string,
  productCache?: ReadonlyMap<string, Product>,
): StoredCartItem[] {
  if (selectedPack === undefined) {
    return entries.filter((entry) => entry.id !== productId)
  }
  const cachedProduct = productCache?.get(productId)
  const defaultPack = cachedProduct ? getDefaultPack(cachedProduct) : undefined
  return entries.filter(
    (entry) => !matchesCartEntry(entry, productId, selectedPack, defaultPack),
  )
}

export function updateStoredCartQuantity(
  entries: StoredCartItem[],
  productId: string,
  quantity: number,
  stockOverrides: Record<string, number>,
  productCache: ReadonlyMap<string, Product>,
  selectedPack?: string,
): StoredCartItem[] {
  const normalizedQty = Math.floor(quantity)
  if (normalizedQty <= 0) {
    return removeProductFromStoredCart(entries, productId, selectedPack, productCache)
  }

  const cachedProduct = productCache.get(productId)
  const defaultPack = cachedProduct ? getDefaultPack(cachedProduct) : undefined
  const targetIdx = entries.findIndex((entry) =>
    matchesCartEntry(entry, productId, selectedPack, defaultPack),
  )
  if (targetIdx === -1) return entries
  const target = entries[targetIdx]

  const liveStock = cachedProduct
    ? getEffectiveStock(productId, cachedProduct.stock, stockOverrides)
    : normalizedQty
  const targetPack = cachedProduct ? resolveEntryPack(cachedProduct, target.selectedPack) : ''
  const otherUnits = cachedProduct
    ? Math.max(
        0,
        getStoredCartStockUnits(entries, cachedProduct) -
          getLineStockUnits(cachedProduct, targetPack, target.quantity),
      )
    : 0
  const isDecrement = normalizedQty < target.quantity
  // Allow decrementing cleanly against liveStock when combined multi-pack quantities exceed it.
  const maxForLine = cachedProduct
    ? getMaxPackQuantity(
        isDecrement ? Math.max(0, liveStock) : Math.max(0, liveStock - otherUnits),
        cachedProduct.unit,
        cachedProduct.packOptions,
        targetPack,
      )
    : normalizedQty
  const clamped = Math.min(normalizedQty, maxForLine)

  if (clamped <= 0) {
    return removeProductFromStoredCart(entries, productId, selectedPack, productCache)
  }
  if (clamped === target.quantity) return entries

  return entries.map((entry, idx) =>
    idx === targetIdx ? { ...entry, quantity: clamped } : entry,
  )
}
