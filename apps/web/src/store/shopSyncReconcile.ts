import type { Product, StoredCartItem } from '~/types/shop'
import {
  getCartLineKey,
  getDefaultPack,
  getLineStockUnits,
  getVariantProduct,
  getVariantStockKey,
  resolveProductVariant,
} from '~/utils/cartHelpers'
import { getMaxPackQuantity } from '~/utils/format'
import { buildProductLookupMap } from './shopProductCache'
import { EMPTY_CART_ENTRIES, EMPTY_WISHLIST } from './shopTypes'

export function reconcileSyncedCartEntries(
  latestEntries: StoredCartItem[],
  requestedIds: string[],
  products: Product[],
): { nextEntries: StoredCartItem[]; entriesChanged: boolean } {
  const returnedByKey = buildProductLookupMap(products)
  const requestedSet = new Set(requestedIds)
  const mergedByKey = new Map<string, StoredCartItem>()
  const remainingStockByKey = new Map<string, number>()
  let entriesChanged = false

  // Prune only verified-missing IDs; preserve items added while the request was in flight.
  for (const entry of latestEntries) {
    const packKey = entry.selectedPack ? entry.selectedPack.trim() : ''
    const rawVariantId = entry.variantId ? entry.variantId.trim() : ''
    if (!requestedSet.has(entry.id)) {
      const key = getCartLineKey(entry.id, packKey, rawVariantId || undefined)
      const prev = mergedByKey.get(key)
      if (prev) {
        prev.quantity += entry.quantity
      } else {
        mergedByKey.set(key, {
          id: entry.id,
          quantity: entry.quantity,
          ...(packKey ? { selectedPack: packKey } : {}),
          ...(rawVariantId ? { variantId: rawVariantId } : {}),
        })
      }
      continue
    }

    const match = returnedByKey.get(entry.id)
    if (!match) {
      entriesChanged = true
      continue
    }
    if (match.id !== entry.id) {
      entriesChanged = true
    }

    const hasVariants = Array.isArray(match.variants) && match.variants.length > 0
    if (rawVariantId && hasVariants && !match.variants!.some((v) => v.id === rawVariantId)) {
      entriesChanged = true
      continue
    }

    const resolvedVariant = resolveProductVariant(match, rawVariantId || undefined)
    const resolvedVariantId = resolvedVariant?.id ?? ''
    if (resolvedVariantId !== rawVariantId) {
      entriesChanged = true
    }

    const sellable = getVariantProduct(match, resolvedVariant)
    const resolvedPack = packKey && sellable.packOptions.includes(packKey) ? packKey : ''
    if (resolvedPack !== packKey) {
      entriesChanged = true
    }

    // Clamp stored quantity using pack multipliers so multi-pack lines never exceed live stock.
    const stockKey = getVariantStockKey(match.id, resolvedVariantId || undefined)
    const liveBaseStock = resolvedVariant ? resolvedVariant.stock : match.stock
    const effectivePack = resolvedPack || getDefaultPack(sellable)
    let clampedQty = entry.quantity
    if (liveBaseStock > 0) {
      const remaining = remainingStockByKey.has(stockKey)
        ? remainingStockByKey.get(stockKey)!
        : liveBaseStock
      const maxPacks =
        remaining > 0
          ? getMaxPackQuantity(remaining, sellable.unit, sellable.packOptions, effectivePack)
          : 0
      if (maxPacks <= 0) {
        entriesChanged = true
        continue
      }
      clampedQty = Math.min(entry.quantity, maxPacks)
      const usedUnits = getLineStockUnits(sellable, effectivePack, clampedQty)
      remainingStockByKey.set(stockKey, Math.max(0, remaining - usedUnits))
      if (clampedQty !== entry.quantity) {
        entriesChanged = true
      }
    }

    const key = getCartLineKey(match.id, resolvedPack, resolvedVariantId || undefined)
    const existing = mergedByKey.get(key)
    if (existing) {
      entriesChanged = true
      existing.quantity += clampedQty
    } else {
      mergedByKey.set(key, {
        id: match.id,
        quantity: clampedQty,
        ...(resolvedPack ? { selectedPack: resolvedPack } : {}),
        ...(resolvedVariantId ? { variantId: resolvedVariantId } : {}),
      })
    }
  }

  const nextEntries: StoredCartItem[] =
    mergedByKey.size === 0 ? EMPTY_CART_ENTRIES : Array.from(mergedByKey.values())

  return { nextEntries, entriesChanged }
}

export function reconcileSyncedWishlist(
  latestWishlist: string[],
  requestedIds: string[],
  products: Product[],
): { finalWishlist: string[]; wishlistChanged: boolean } {
  const returnedByKey = buildProductLookupMap(products)
  const requestedSet = new Set(requestedIds)
  const seen = new Set<string>()
  const nextWishlist: string[] = []
  let wishlistChanged = false

  for (const id of latestWishlist) {
    if (!requestedSet.has(id)) {
      if (!seen.has(id)) {
        seen.add(id)
        nextWishlist.push(id)
      }
      continue
    }
    const match = returnedByKey.get(id)
    if (!match) {
      wishlistChanged = true
      continue
    }
    if (match.id !== id || seen.has(match.id)) {
      wishlistChanged = true
    }
    if (!seen.has(match.id)) {
      seen.add(match.id)
      nextWishlist.push(match.id)
    }
  }

  const finalWishlist = nextWishlist.length > 0 ? nextWishlist : EMPTY_WISHLIST
  return { finalWishlist, wishlistChanged }
}
