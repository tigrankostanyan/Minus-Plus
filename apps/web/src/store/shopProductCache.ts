import type { Product } from '~/types/shop'
import { EMPTY_PRODUCTS } from './shopTypes'

const MAX_PRODUCT_CACHE = 400
const PRODUCT_CACHE_TTL_MS = 60_000

export interface ShopProductCache {
  readonly cache: Map<string, Product>
  hasFresh: (id: string, now?: number) => boolean
  cacheProducts: (products: Product[], options?: { synthetic?: boolean }) => void
  resolveWishlistProducts: (ids: string[]) => Product[]
}

export function createShopProductCache(isProductPinned: (id: string) => boolean): ShopProductCache {
  const cache = new Map<string, Product>()
  const cachedAtById = new Map<string, number>()

  const hasFresh = (id: string, now = Date.now()): boolean => {
    if (!cache.has(id)) return false
    const cachedAt = cachedAtById.get(id) ?? 0
    return now - cachedAt < PRODUCT_CACHE_TTL_MS
  }

  const evictIfNeeded = () => {
    if (cache.size <= MAX_PRODUCT_CACHE) return
    for (const key of cache.keys()) {
      if (cache.size <= MAX_PRODUCT_CACHE) break
      if (isProductPinned(key)) continue
      cache.delete(key)
      cachedAtById.delete(key)
    }
  }

  const cacheProducts = (products: Product[], options?: { synthetic?: boolean }) => {
    const now = Date.now()
    for (const product of products) {
      if (!product?.id) continue
      const existing = cache.get(product.id)
      const isSynthetic =
        Boolean(options?.synthetic) || (product.category === 'all' && !product.categoryLabel)
      if (isSynthetic && existing) {
        continue
      }
      const merged: Product =
        existing && !product.description && existing.description
          ? {
              ...product,
              description: existing.description,
              specs:
                product.specs?.weight ||
                product.specs?.origin ||
                product.specs?.shelfLife ||
                product.specs?.storage
                  ? product.specs
                  : existing.specs,
            }
          : product
      // Refresh insertion order for LRU eviction.
      cache.delete(product.id)
      cache.set(product.id, merged)
      cachedAtById.set(product.id, now)
    }
    evictIfNeeded()
  }

  const resolveWishlistProducts = (ids: string[]): Product[] => {
    if (ids.length === 0) return EMPTY_PRODUCTS
    const items: Product[] = []
    for (const id of ids) {
      const product = cache.get(id)
      if (product) items.push(product)
    }
    return items.length > 0 ? items : EMPTY_PRODUCTS
  }

  return {
    cache,
    hasFresh,
    cacheProducts,
    resolveWishlistProducts,
  }
}

export function buildProductLookupMap(products: Product[]): Map<string, Product> {
  const map = new Map<string, Product>()
  for (const product of products) {
    map.set(product.id, product)
    if (product.dbId !== undefined && product.dbId !== null) {
      map.set(String(product.dbId), product)
    }
  }
  return map
}

export function clearStockOverridesForProducts(
  stockOverrides: Record<string, number>,
  products: Product[],
  requestedIds: string[],
): { nextOverrides: Record<string, number>; changed: boolean } {
  let changed = false
  const next = { ...stockOverrides }
  const idPrefixes = new Set<string>(requestedIds)

  for (const product of products) {
    idPrefixes.add(product.id)
    if (product.dbId !== undefined && product.dbId !== null) {
      idPrefixes.add(String(product.dbId))
    }
  }

  for (const key of Object.keys(next)) {
    const baseId = key.includes('::') ? key.slice(0, key.indexOf('::')) : key
    if (idPrefixes.has(key) || idPrefixes.has(baseId)) {
      delete next[key]
      changed = true
    }
  }

  return changed
    ? { nextOverrides: next, changed: true }
    : { nextOverrides: stockOverrides, changed: false }
}
