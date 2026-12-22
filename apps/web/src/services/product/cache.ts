import type { PaginatedProductsResult, ProductDetailResult } from './types'

export const SSR_DYNAMIC_CACHE_MAX = 200
export const SSR_CACHE_TTL_MS = 30_000
const ssrGlobalCache = new Map<string, { expiresAt: number; data: unknown }>()
const ssrDynamicCache = new Map<string, { expiresAt: number; data: unknown }>()
const ssrInFlight = new Map<string, Promise<unknown>>()

const CLIENT_GLOBAL_CACHE = new Map<string, { expiresAt: number; data: unknown }>()
const CLIENT_LAST_GOOD = new Map<string, unknown>()
const CLIENT_GLOBAL_IN_FLIGHT = new Map<string, Promise<unknown>>()

export const CLIENT_PAGE_CACHE_MAX = 30
export const CLIENT_PAGE_CACHE_TTL_MS = 30_000
export const clientPageCache = new Map<string, { expiresAt: number; data: PaginatedProductsResult }>()
export const clientPageInFlight = new Map<string, Promise<PaginatedProductsResult>>()

export const CLIENT_PRODUCT_CACHE_MAX = 30
export const CLIENT_PRODUCT_CACHE_TTL_MS = 30_000
export const clientProductCache = new Map<string, { expiresAt: number; data: ProductDetailResult }>()
export const clientProductInFlight = new Map<string, Promise<ProductDetailResult>>()

export function invalidateStorefrontCaches(): void {
  CLIENT_GLOBAL_CACHE.clear()
  CLIENT_LAST_GOOD.clear()
  ssrGlobalCache.clear()
  ssrDynamicCache.clear()
}

export function clearClientPageCache(): void {
  clientPageCache.clear()
  clientProductCache.clear()
}

export function getFromLruMap<T>(
  cache: Map<string, { expiresAt: number; data: T }>,
  key: string,
  now = Date.now(),
): T | undefined {
  const entry = cache.get(key)
  if (!entry) return undefined
  if (entry.expiresAt <= now) {
    cache.delete(key)
    return undefined
  }
  cache.delete(key)
  cache.set(key, entry)
  return entry.data
}

export function setInLruMap<T>(
  cache: Map<string, { expiresAt: number; data: T }>,
  key: string,
  data: T,
  ttlMs: number,
  maxSize: number,
): void {
  const now = Date.now()
  if (cache.has(key)) {
    cache.delete(key)
  } else if (cache.size >= maxSize) {
    for (const [k, v] of cache) {
      if (v.expiresAt <= now) cache.delete(k)
    }
    while (cache.size >= maxSize) {
      const oldestKey = cache.keys().next().value
      if (oldestKey === undefined) break
      cache.delete(oldestKey)
    }
  }
  cache.set(key, { expiresAt: now + ttlMs, data })
}

export function raceWithAbort<T>(
  promise: Promise<T>,
  signal: AbortSignal | undefined,
  onAbortValue: () => T,
): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) return Promise.resolve(onAbortValue())
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => resolve(onAbortValue())
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (err) => {
        signal.removeEventListener('abort', onAbort)
        reject(err)
      },
    )
  })
}

export async function ssrFetchCached<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  shouldCache: (val: T) => boolean = (val) => val !== null && val !== undefined,
  scope: 'global' | 'dynamic' = 'global',
): Promise<T> {
  if (typeof window !== 'undefined') {
    return loader()
  }

  const cache = scope === 'global' ? ssrGlobalCache : ssrDynamicCache
  const now = Date.now()
  if (scope === 'dynamic') {
    const hit = getFromLruMap(cache, key, now)
    if (hit !== undefined) return hit as T
  } else {
    const cached = cache.get(key)
    if (cached && cached.expiresAt > now) {
      return cached.data as T
    }
  }

  const existing = ssrInFlight.get(key)
  if (existing) {
    return existing as Promise<T>
  }

  const promise = (async () => {
    try {
      const value = await loader()
      if (ttlMs > 0 && shouldCache(value)) {
        if (scope === 'dynamic') {
          setInLruMap(cache, key, value, ttlMs, SSR_DYNAMIC_CACHE_MAX)
        } else {
          cache.set(key, { expiresAt: Date.now() + ttlMs, data: value })
        }
      }
      return value
    } finally {
      ssrInFlight.delete(key)
    }
  })()

  ssrInFlight.set(key, promise)
  return promise
}

export async function clientFetchCached<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<{ ok: boolean; value: T }>,
  options?: { fallbackToLastGood?: boolean },
): Promise<T> {
  const now = Date.now()
  const cached = CLIENT_GLOBAL_CACHE.get(key)
  if (cached && cached.expiresAt > now) {
    return cached.data as T
  }

  const existing = CLIENT_GLOBAL_IN_FLIGHT.get(key)
  if (existing) {
    return existing as Promise<T>
  }

  const promise = (async () => {
    try {
      const { ok, value } = await loader()
      if (ok) {
        CLIENT_GLOBAL_CACHE.set(key, { expiresAt: Date.now() + ttlMs, data: value })
        if (options?.fallbackToLastGood) {
          CLIENT_LAST_GOOD.set(key, value)
        }
        return value
      }
      if (options?.fallbackToLastGood && CLIENT_LAST_GOOD.has(key)) {
        return CLIENT_LAST_GOOD.get(key) as T
      }
      return value
    } finally {
      CLIENT_GLOBAL_IN_FLIGHT.delete(key)
    }
  })()

  CLIENT_GLOBAL_IN_FLIGHT.set(key, promise)
  return promise
}
