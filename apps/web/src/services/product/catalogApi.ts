import type { Product, ProductFilter } from '~/types/shop'
import {
  CLIENT_PAGE_CACHE_MAX,
  CLIENT_PAGE_CACHE_TTL_MS,
  clientPageCache,
  clientPageInFlight,
  getFromLruMap,
  raceWithAbort,
  setInLruMap,
  ssrFetchCached,
} from './cache'
import { apiGetResult } from './http'
import { slimProductForList } from './mappers'
import type { PaginatedProductsResult } from './types'

export async function filterProductsPage(
  filter: ProductFilter = {},
  signal?: AbortSignal,
): Promise<PaginatedProductsResult> {
  const params = new URLSearchParams()
  if (filter.category && filter.category !== 'all') params.set('category', filter.category)
  if (filter.subcategory) params.set('subcategory', filter.subcategory)
  if (filter.query?.trim()) params.set('q', filter.query.trim())
  if (filter.maxPrice !== undefined) params.set('maxPrice', String(filter.maxPrice))
  if (filter.tags && filter.tags.length > 0) params.set('tags', filter.tags.join(','))
  if (filter.tab) params.set('tab', filter.tab)
  if (filter.sort) params.set('sort', filter.sort)
  const reqPage = filter.page ?? 1
  const reqLimit = filter.limit ?? 24
  params.set('page', String(reqPage))
  params.set('limit', String(reqLimit))
  params.set('fields', 'card')

  const qs = params.toString()
  const makeAborted = (): PaginatedProductsResult => ({
    products: [],
    total: 0,
    page: reqPage,
    limit: reqLimit,
    totalPages: 1,
    error: false,
    aborted: true,
  })

  if (signal?.aborted) {
    return makeAborted()
  }

  const fetchFromServer = async (): Promise<PaginatedProductsResult> => {
    let apiRes = await apiGetResult<{
      products?: Product[]
      total?: number
      page?: number
      limit?: number
      totalPages?: number
    }>(`/products?${qs}`, signal)

    if (!apiRes.ok && !apiRes.aborted && (apiRes.status === null || apiRes.status >= 500)) {
      await new Promise((resolve) => setTimeout(resolve, 300))
      if (!signal?.aborted) {
        apiRes = await apiGetResult<{
          products?: Product[]
          total?: number
          page?: number
          limit?: number
          totalPages?: number
        }>(`/products?${qs}`, signal)
      }
    }

    if (!apiRes.ok) {
      return {
        products: [],
        total: 0,
        page: reqPage,
        limit: reqLimit,
        totalPages: 1,
        error: !apiRes.aborted,
        aborted: apiRes.aborted,
      }
    }

    const res = apiRes.data
    const products = Array.isArray(res?.products)
      ? res.products.map(slimProductForList)
      : []
    const total = typeof res?.total === 'number' ? res.total : products.length
    const page = typeof res?.page === 'number' ? res.page : reqPage
    const limit = typeof res?.limit === 'number' ? res.limit : reqLimit
    const totalPages =
      typeof res?.totalPages === 'number'
        ? res.totalPages
        : Math.max(1, Math.ceil(total / limit))

    return {
      products,
      total,
      page,
      limit,
      totalPages,
      error: false,
    }
  }

  // SSR: coalesce concurrent requests; cache non-free-text pages in dynamic LRU
  if (typeof window === 'undefined') {
    const isFreeTextSearch = Boolean(filter.query?.trim())
    return ssrFetchCached(
      `shop:${qs}`,
      isFreeTextSearch ? 0 : 30_000,
      fetchFromServer,
      (val) => !val.error && !val.aborted,
      'dynamic',
    )
  }

  // CSR: true LRU hit + signal-safe in-flight deduplication
  const cached = getFromLruMap(clientPageCache, qs)
  if (cached !== undefined) {
    return cached
  }

  let sharedPromise = clientPageInFlight.get(qs)
  if (!sharedPromise) {
    sharedPromise = fetchFromServer()
      .then((result) => {
        if (!result.error && !result.aborted) {
          setInLruMap(clientPageCache, qs, result, CLIENT_PAGE_CACHE_TTL_MS, CLIENT_PAGE_CACHE_MAX)
        }
        return result
      })
      .finally(() => {
        clientPageInFlight.delete(qs)
      })
    clientPageInFlight.set(qs, sharedPromise)
  }

  return raceWithAbort(sharedPromise, signal, makeAborted)
}

export async function filterProducts(
  filter: ProductFilter = {},
  signal?: AbortSignal,
): Promise<Product[]> {
  const res = await filterProductsPage(filter, signal)
  return res.products
}

export async function loadShopProducts(filter: ProductFilter = {}, signal?: AbortSignal) {
  return filterProductsPage(
    {
      ...filter,
      page: filter.page ?? 1,
      limit: filter.limit ?? 24,
    },
    signal,
  )
}
