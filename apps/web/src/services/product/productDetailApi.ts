import type { Product } from '~/types/shop'
import {
  CLIENT_PRODUCT_CACHE_MAX,
  CLIENT_PRODUCT_CACHE_TTL_MS,
  clientProductCache,
  clientProductInFlight,
  getFromLruMap,
  raceWithAbort,
  setInLruMap,
  ssrFetchCached,
} from './cache'
import { apiGet, apiGetResult } from './http'
import { hydrateProduct } from './mappers'
import type { ProductDetailResult } from './types'

const BY_IDS_BATCH_SIZE = 50

export async function fetchProductById(id: string): Promise<Product | null> {
  const res = await apiGet<{ product?: Product }>(`/products/${encodeURIComponent(id)}`)
  return res?.product ? hydrateProduct(res.product) : null
}

export async function fetchProductsByIds(
  ids: string[],
  signal?: AbortSignal,
): Promise<Product[] | null> {
  const uniqueIds = Array.from(
    new Set(ids.map((id) => id.trim()).filter((id) => id.length > 0)),
  )
  if (uniqueIds.length === 0) return []

  const chunks: string[][] = []
  for (let i = 0; i < uniqueIds.length; i += BY_IDS_BATCH_SIZE) {
    chunks.push(uniqueIds.slice(i, i + BY_IDS_BATCH_SIZE))
  }

  const responses = await Promise.all(
    chunks.map((chunk) => {
      const qs = new URLSearchParams({ ids: chunk.join(','), fields: 'card' }).toString()
      return apiGet<{ products?: Product[] }>(`/products/by-ids?${qs}`, signal)
    }),
  )

  const merged: Product[] = []
  for (const res of responses) {
    if (!res || !Array.isArray(res.products)) return null
    for (const raw of res.products) {
      merged.push(hydrateProduct(raw))
    }
  }
  return merged
}

export async function loadProductDetail(
  id: string,
  signal?: AbortSignal,
): Promise<ProductDetailResult> {
  const normalizedId = id.trim()
  const cacheKey = normalizedId.toLowerCase()
  const makeAborted = (): ProductDetailResult => ({
    product: null,
    related: [],
    error: false,
    aborted: true,
  })

  if (signal?.aborted) {
    return makeAborted()
  }

  // Avoid passing per-caller AbortSignal into shared fetches so one abort cannot poison coalesced callers.
  const fetchDetail = async (): Promise<ProductDetailResult> => {
    const apiRes = await apiGetResult<{
      product?: Product | null
      related?: Product[]
    }>(`/products/${encodeURIComponent(normalizedId)}`)

    if (!apiRes.ok) {
      const isNotFound = apiRes.status === 404
      return {
        product: null,
        related: [],
        error: !isNotFound,
      }
    }

    const res = apiRes.data
    if (!res?.product) {
      return {
        product: null,
        related: [],
        error: false,
      }
    }
    return {
      product: hydrateProduct(res.product),
      related: Array.isArray(res.related) ? res.related.map(hydrateProduct) : [],
      error: false,
    }
  }

  if (typeof window === 'undefined') {
    return ssrFetchCached(
      `product-detail:${cacheKey}`,
      15_000,
      fetchDetail,
      (val) => Boolean(val.product),
      'dynamic',
    )
  }

  const cached = getFromLruMap(clientProductCache, cacheKey)
  if (cached !== undefined) {
    return cached
  }

  let sharedPromise = clientProductInFlight.get(cacheKey)
  if (!sharedPromise) {
    sharedPromise = fetchDetail()
      .then((result) => {
        if (result.product && !result.error) {
          setInLruMap(
            clientProductCache,
            cacheKey,
            result,
            CLIENT_PRODUCT_CACHE_TTL_MS,
            CLIENT_PRODUCT_CACHE_MAX,
          )
        }
        return result
      })
      .finally(() => {
        clientProductInFlight.delete(cacheKey)
      })
    clientProductInFlight.set(cacheKey, sharedPromise)
  }

  return raceWithAbort(sharedPromise, signal, makeAborted)
}
