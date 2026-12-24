import type { Product, StoredCartItem } from '~/types/shop'
import { getDefaultPack, getMaxPackQuantity } from '~/utils/format'
import { toStoredCartEntries } from '~/utils/cart/cartSelectors'
import {
  MAX_CART_LINES,
  getCartLineKey,
  getEffectiveVariantStock,
  getLineStockUnits,
  getMaxAddablePackQuantity,
  getVariantProduct,
  getStoredCartStockUnits,
  hasOrderableProductPrice,
  matchesCartEntry,
  resolveEntryPack,
  resolveProductVariant,
  type AddProductResult,
} from '~/utils/cart/cartStock'

export function addProductToStoredCart(
  entries: StoredCartItem[],
  product: Product,
  quantity: number,
  stockOverrides: Record<string, number>,
  selectedPack?: string,
  variantId?: string,
): AddProductResult {
  const variant = resolveProductVariant(product, variantId)
  const sellable = getVariantProduct(product, variant)
  const defaultPack = getDefaultPack(sellable)
  const pack = resolveEntryPack(sellable, selectedPack)
  const effVariantId = variant?.id
  const liveStock = getEffectiveVariantStock(product, stockOverrides, effVariantId)
  if (!hasOrderableProductPrice(sellable, pack)) {
    return { nextEntries: entries, status: 'invalid-price', liveStock, addedQty: 0, pack, variant }
  }
  if (liveStock <= 0) {
    return { nextEntries: entries, status: 'out-of-stock', liveStock, addedQty: 0, pack, variant }
  }

  const normalizedQty = Math.max(1, Math.floor(quantity))
  const available = getMaxAddablePackQuantity(entries, product, liveStock, pack, effVariantId)
  if (available <= 0) {
    return { nextEntries: entries, status: 'at-cap', liveStock, addedQty: 0, pack, variant }
  }

  const idx = entries.findIndex((entry) =>
    matchesCartEntry(entry, product.id, pack, defaultPack, effVariantId),
  )
  const addQty = Math.min(normalizedQty, available)
  if (idx === -1 && entries.length >= MAX_CART_LINES) {
    return { nextEntries: entries, status: 'cart-full', liveStock, addedQty: 0, pack, variant }
  }
  const nextEntries =
    idx === -1
      ? [
          ...entries,
          {
            id: product.id,
            quantity: addQty,
            selectedPack: pack,
            ...(effVariantId ? { variantId: effVariantId } : {}),
          },
        ]
      : entries.map((entry, i) =>
          i === idx
            ? {
                id: entry.id,
                quantity: entry.quantity + addQty,
                selectedPack: pack,
                ...(effVariantId ? { variantId: effVariantId } : {}),
              }
            : entry,
        )

  return {
    nextEntries,
    status: normalizedQty > available ? 'clamped' : 'added',
    liveStock,
    addedQty: addQty,
    pack,
    variant,
  }
}

export function addMultipleProductsToStoredCart(
  entries: StoredCartItem[],
  products: Product[],
  stockOverrides: Record<string, number>,
): { nextEntries: StoredCartItem[]; addedCount: number } {
  let addedCount = 0
  const nextEntries = toStoredCartEntries(entries)
  const totalByStockKey = new Map<string, number>()
  const indexByLineKey = new Map<string, number>()

  for (let i = 0; i < nextEntries.length; i++) {
    const e = nextEntries[i]
    indexByLineKey.set(getCartLineKey(e.id, e.selectedPack ?? '', e.variantId), i)
  }

  for (const product of products) {
    const variant = resolveProductVariant(product)
    const sellable = getVariantProduct(product, variant)
    if (!hasOrderableProductPrice(sellable)) continue
    const effVariantId = variant?.id
    const stockKey = effVariantId ? `${product.id}::${effVariantId}` : product.id
    if (!totalByStockKey.has(stockKey)) {
      totalByStockKey.set(stockKey, getStoredCartStockUnits(nextEntries, product, effVariantId))
    }
    const liveStock = getEffectiveVariantStock(product, stockOverrides, effVariantId)
    if (liveStock <= 0) continue

    const currentQty = totalByStockKey.get(stockKey) ?? 0
    if (currentQty >= liveStock) continue

    const defaultPack = getDefaultPack(sellable)
    const lineKey = getCartLineKey(product.id, defaultPack, effVariantId)
    let idx = indexByLineKey.get(lineKey)
    if (idx === undefined && !effVariantId) {
      idx = indexByLineKey.get(`${product.id}::`)
    }
    if (idx === undefined) {
      if (nextEntries.length >= MAX_CART_LINES) continue
      const newIdx = nextEntries.length
      nextEntries.push({
        id: product.id,
        quantity: 1,
        selectedPack: defaultPack,
        ...(effVariantId ? { variantId: effVariantId } : {}),
      })
      indexByLineKey.set(lineKey, newIdx)
    } else {
      nextEntries[idx] = {
        ...nextEntries[idx],
        quantity: nextEntries[idx].quantity + 1,
        selectedPack: defaultPack,
        ...(effVariantId ? { variantId: effVariantId } : {}),
      }
      indexByLineKey.set(lineKey, idx)
    }
    totalByStockKey.set(stockKey, currentQty + 1)
    addedCount += 1
  }

  return addedCount > 0 ? { nextEntries, addedCount } : { nextEntries: entries, addedCount: 0 }
}

export function removeProductFromStoredCart(
  entries: StoredCartItem[],
  productId: string,
  selectedPack?: string,
  productCache?: ReadonlyMap<string, Product>,
  variantId?: string,
): StoredCartItem[] {
  if (selectedPack === undefined && variantId === undefined) {
    return entries.filter((entry) => entry.id !== productId)
  }
  const cachedProduct = productCache?.get(productId)
  const defaultPack = cachedProduct ? getDefaultPack(cachedProduct) : undefined
  return entries.filter(
    (entry) => !matchesCartEntry(entry, productId, selectedPack, defaultPack, variantId),
  )
}

export function updateStoredCartQuantity(
  entries: StoredCartItem[],
  productId: string,
  quantity: number,
  stockOverrides: Record<string, number>,
  productCache: ReadonlyMap<string, Product>,
  selectedPack?: string,
  variantId?: string,
): StoredCartItem[] {
  const normalizedQty = Math.floor(quantity)
  if (normalizedQty <= 0) {
    return removeProductFromStoredCart(entries, productId, selectedPack, productCache, variantId)
  }

  const rawCachedProduct = productCache.get(productId)
  const cachedProduct = rawCachedProduct
    ? getVariantProduct(
        rawCachedProduct,
        resolveProductVariant(rawCachedProduct, entries.find((e) => matchesCartEntry(e, productId, selectedPack, undefined, variantId))?.variantId ?? variantId),
      )
    : undefined
  const defaultPack = cachedProduct ? getDefaultPack(cachedProduct) : undefined
  const targetIdx = entries.findIndex((entry) =>
    matchesCartEntry(entry, productId, selectedPack, defaultPack, variantId),
  )
  if (targetIdx === -1) return entries
  const target = entries[targetIdx]

  const effVariantId = target.variantId ?? variantId
  const liveStock = cachedProduct
    ? getEffectiveVariantStock(rawCachedProduct as Product, stockOverrides, effVariantId)
    : normalizedQty
  const targetPack = cachedProduct ? resolveEntryPack(cachedProduct, target.selectedPack) : ''
  const isDecrement = normalizedQty < target.quantity
  if (cachedProduct && !hasOrderableProductPrice(cachedProduct, targetPack)) {
    return removeProductFromStoredCart(entries, productId, selectedPack, productCache, effVariantId)
  }
  const otherUnits = cachedProduct
    ? Math.max(
        0,
        getStoredCartStockUnits(entries, rawCachedProduct as Product, effVariantId) -
          getLineStockUnits(cachedProduct, targetPack, target.quantity),
      )
    : 0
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
    return removeProductFromStoredCart(entries, productId, selectedPack, productCache, effVariantId)
  }
  if (clamped === target.quantity) return entries

  return entries.map((entry, idx) =>
    idx === targetIdx ? { ...entry, quantity: clamped } : entry,
  )
}
