import { useSyncExternalStore } from 'react'

// Remembers WHICH variant of a product the customer wishlisted (productId -> variantId).
// Entries saved before this existed have no record: the wishlist then asks for a choice
// instead of silently adding some other variant.
const KEY = 'pm_wishlist_variants'
const listeners = new Set<() => void>()
let cache: Record<string, string> | null = null
const EMPTY: Record<string, string> = {}

function read(): Record<string, string> {
  if (cache) return cache
  if (typeof window === 'undefined') return EMPTY
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) || '{}')
    const clean: Record<string, string> = {}
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string' && v) clean[k] = v.slice(0, 64)
      }
    }
    cache = clean
  } catch {
    cache = {}
  }
  return cache
}

function write(next: Record<string, string>) {
  cache = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // storage unavailable: keep in-memory value only
  }
  listeners.forEach((l) => l())
}

export function getWishlistVariantId(productId: string): string | undefined {
  return read()[productId]
}

export function setWishlistVariantId(productId: string, variantId?: string) {
  const current = read()
  if (variantId) {
    if (current[productId] === variantId) return
    write({ ...current, [productId]: variantId })
  } else if (productId in current) {
    const { [productId]: _removed, ...rest } = current
    write(rest)
  }
}

export function useWishlistVariantId(productId: string): string | undefined {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => getWishlistVariantId(productId),
    () => undefined,
  )
}
