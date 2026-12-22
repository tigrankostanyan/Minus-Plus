import { createServerFn } from '@tanstack/react-start'
import {
  getDealImageUrl,
  getHeroSlideImageUrl,
  getProductGalleryUrls,
  getProductImageUrl,
  getPromoBannerImageUrl,
  getSiteImages,
  getSiteLogoUrl,
} from '~/lib/media'
import type {
  AboutInfo,
  Category,
  DealItem,
  HeroSlide,
  Product,
  ProductFilter,
  PromoBannerItem,
  SiteSettingsData,
  StoreContact,
} from '~/types/shop'

function getApiBase(): string {
  if (typeof window === 'undefined') {
    const target = process.env.API_PROXY_TARGET || 'http://127.0.0.1:3300'
    return `${target.replace(/\/+$/, '')}/api/v1`
  }
  return '/api/v1'
}

function createRequestSignal(
  externalSignal?: AbortSignal,
  timeoutMs = 5000,
): { signal: AbortSignal; cleanup: () => void } {
  const anyFn = (AbortSignal as unknown as { any?: (signals: AbortSignal[]) => AbortSignal }).any
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    const timeoutSignal = AbortSignal.timeout(timeoutMs)
    if (!externalSignal) {
      return { signal: timeoutSignal, cleanup: () => {} }
    }
    if (typeof anyFn === 'function') {
      return { signal: anyFn([externalSignal, timeoutSignal]), cleanup: () => {} }
    }
  }

  const controller = new AbortController()
  const onExternalAbort = () => controller.abort(externalSignal?.reason)
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason)
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    },
  }
}

const SSR_DYNAMIC_CACHE_MAX = 200
const SSR_CACHE_TTL_MS = 30_000
const ssrGlobalCache = new Map<string, { expiresAt: number; data: unknown }>()
const ssrDynamicCache = new Map<string, { expiresAt: number; data: unknown }>()
const ssrInFlight = new Map<string, Promise<unknown>>()

const CLIENT_GLOBAL_CACHE = new Map<string, { expiresAt: number; data: unknown }>()
const CLIENT_LAST_GOOD = new Map<string, unknown>()
const CLIENT_GLOBAL_IN_FLIGHT = new Map<string, Promise<unknown>>()

export function invalidateStorefrontCaches(): void {
  CLIENT_GLOBAL_CACHE.clear()
  CLIENT_LAST_GOOD.clear()
  ssrGlobalCache.clear()
  ssrDynamicCache.clear()
}

function getFromLruMap<T>(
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

function setInLruMap<T>(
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

function raceWithAbort<T>(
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

async function ssrFetchCached<T>(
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

async function clientFetchCached<T>(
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

interface ApiGetSuccess<T> {
  ok: true
  data: T
}

interface ApiGetFailure {
  ok: false
  status: number | null
  aborted: boolean
}

type ApiGetResult<T> = ApiGetSuccess<T> | ApiGetFailure

function getInternalSsrHeaders(): Record<string, string> | undefined {
  if (typeof window !== 'undefined') return undefined
  const headers: Record<string, string> = {
    'User-Agent': 'PlusMinus-Web-SSR/1.0',
  }
  const secret = process.env.INTERNAL_SSR_SECRET?.trim()
  if (secret) {
    headers['X-Internal-SSR-Secret'] = secret
  }
  return headers
}

async function apiGetResult<T>(
  path: string,
  signal?: AbortSignal,
  timeoutMs = 8000,
): Promise<ApiGetResult<T>> {
  const { signal: combinedSignal, cleanup } = createRequestSignal(signal, timeoutMs)
  try {
    const response = await fetch(`${getApiBase()}${path}`, {
      headers: getInternalSsrHeaders(),
      signal: combinedSignal,
    })
    if (!response.ok) {
      return { ok: false, status: response.status, aborted: false }
    }
    return { ok: true, data: (await response.json()) as T }
  } catch (err) {
    const aborted =
      Boolean(signal?.aborted) ||
      (err instanceof DOMException && err.name === 'AbortError' && Boolean(signal?.aborted))
    return { ok: false, status: null, aborted }
  } finally {
    cleanup()
  }
}

async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T | null> {
  const res = await apiGetResult<T>(path, signal)
  return res.ok ? res.data : null
}

function hydrateProduct(raw: Product): Product {
  const mainUrl = getProductImageUrl(raw.files, 'large') || raw.image || ''
  const galleryUrls = getProductGalleryUrls(raw.files, 'large')
  const mergedGallery =
    galleryUrls.length > 0
      ? mainUrl && !galleryUrls.includes(mainUrl)
        ? [mainUrl, ...galleryUrls]
        : galleryUrls
      : raw.gallery.length > 0
        ? raw.gallery
        : mainUrl
          ? [mainUrl]
          : []
  const { files: _files, ...rest } = raw
  return {
    ...rest,
    image: mainUrl,
    gallery: mergedGallery,
  }
}

function slimProductForList(raw: Product): Product {
  const hydrated = hydrateProduct(raw)
  return {
    ...hydrated,
    description: '',
    specs: { weight: '', origin: '', shelfLife: '', storage: '' },
  }
}

function hydrateDeal(raw: DealItem): DealItem {
  const { files: _files, ...rest } = raw
  return {
    ...rest,
    image: getDealImageUrl(raw.files, 'large') || raw.image || '',
  }
}

function hydratePromoBanner(raw: PromoBannerItem): PromoBannerItem {
  const { files: _files, ...rest } = raw
  return {
    ...rest,
    image: getPromoBannerImageUrl(raw.files, 'large') || raw.image || '',
  }
}

function hydrateHeroSlide(raw: HeroSlide): HeroSlide {
  const { files: _files, ...rest } = raw
  return {
    ...rest,
    image: getHeroSlideImageUrl(raw.files, 'large') || raw.image || '',
  }
}

export async function fetchHomeProducts(): Promise<Product[]> {
  const load = async () => {
    const res = await apiGetResult<{ products?: Product[] }>('/products/home?fields=card')
    if (!res.ok || !Array.isArray(res.data?.products)) {
      return { ok: false, value: [] as Product[] }
    }
    return { ok: true, value: res.data.products.map(slimProductForList) }
  }

  if (typeof window === 'undefined') {
    const result = await ssrFetchCached(
      'home-products',
      SSR_CACHE_TTL_MS,
      load,
      (r) => r.ok && r.value.length > 0,
      'global',
    )
    return result.value
  }
  return clientFetchCached('home-products', 30_000, load, { fallbackToLastGood: true })
}

export async function fetchCategories(): Promise<Category[]> {
  const load = async () => {
    const res = await apiGetResult<{ categories?: Category[] }>('/categories')
    if (!res.ok || !Array.isArray(res.data?.categories)) {
      return { ok: false, value: [] as Category[] }
    }
    return { ok: true, value: res.data.categories }
  }

  if (typeof window === 'undefined') {
    const result = await ssrFetchCached(
      'categories',
      SSR_CACHE_TTL_MS,
      load,
      (r) => r.ok && r.value.length > 0,
      'global',
    )
    return result.value
  }
  return clientFetchCached('categories', 60_000, load, { fallbackToLastGood: true })
}

export async function fetchDealsOfTheDay(): Promise<DealItem[]> {
  const load = async () => {
    const res = await apiGetResult<{ deals?: DealItem[] }>('/deals')
    if (!res.ok || !Array.isArray(res.data?.deals)) {
      return { ok: false, value: [] as DealItem[] }
    }
    return { ok: true, value: res.data.deals.map(hydrateDeal) }
  }

  if (typeof window === 'undefined') {
    const result = await ssrFetchCached('deals', SSR_CACHE_TTL_MS, load, (r) => r.ok, 'global')
    return result.value
  }
  return clientFetchCached('deals', 30_000, load, { fallbackToLastGood: true })
}

export async function fetchPromoBanners(): Promise<PromoBannerItem[]> {
  const load = async () => {
    const res = await apiGetResult<{ promoBanners?: PromoBannerItem[] }>('/promo-banners')
    if (!res.ok || !Array.isArray(res.data?.promoBanners)) {
      return { ok: false, value: [] as PromoBannerItem[] }
    }
    return { ok: true, value: res.data.promoBanners.map(hydratePromoBanner) }
  }

  if (typeof window === 'undefined') {
    const result = await ssrFetchCached(
      'promo-banners',
      SSR_CACHE_TTL_MS,
      load,
      (r) => r.ok,
      'global',
    )
    return result.value
  }
  return clientFetchCached('promo-banners', 30_000, load, { fallbackToLastGood: true })
}

export async function fetchHeroSlides(): Promise<HeroSlide[]> {
  const load = async () => {
    const res = await apiGetResult<{ heroSlides?: HeroSlide[] }>('/hero-slides')
    if (!res.ok || !Array.isArray(res.data?.heroSlides)) {
      return { ok: false, value: [] as HeroSlide[] }
    }
    return { ok: true, value: res.data.heroSlides.map(hydrateHeroSlide) }
  }

  if (typeof window === 'undefined') {
    const result = await ssrFetchCached(
      'hero-slides',
      SSR_CACHE_TTL_MS,
      load,
      (r) => r.ok && r.value.length > 0,
      'global',
    )
    return result.value
  }
  return clientFetchCached('hero-slides', 30_000, load, { fallbackToLastGood: true })
}

export async function fetchProductById(id: string): Promise<Product | null> {
  const res = await apiGet<{ product?: Product }>(`/products/${encodeURIComponent(id)}`)
  return res?.product ? hydrateProduct(res.product) : null
}

const BY_IDS_BATCH_SIZE = 50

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

export interface PaginatedProductsResult {
  products: Product[]
  total: number
  page: number
  limit: number
  totalPages: number
  error?: boolean
  aborted?: boolean
}

const CLIENT_PAGE_CACHE_MAX = 30
const CLIENT_PAGE_CACHE_TTL_MS = 30_000
const clientPageCache = new Map<string, { expiresAt: number; data: PaginatedProductsResult }>()
const clientPageInFlight = new Map<string, Promise<PaginatedProductsResult>>()

interface ProductDetailResult {
  product: Product | null
  related: Product[]
  error: boolean
  aborted?: boolean
}

const CLIENT_PRODUCT_CACHE_MAX = 30
const CLIENT_PRODUCT_CACHE_TTL_MS = 30_000
const clientProductCache = new Map<string, { expiresAt: number; data: ProductDetailResult }>()
const clientProductInFlight = new Map<string, Promise<ProductDetailResult>>()

export function clearClientPageCache(): void {
  clientPageCache.clear()
  clientProductCache.clear()
}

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

export async function fetchContact(): Promise<StoreContact | null> {
  const load = async () => {
    const res = await apiGetResult<{ contact?: Record<string, unknown> }>('/contact')
    if (!res.ok) return { ok: false, value: null as StoreContact | null }
    const raw = res.data?.contact
    if (!raw || typeof raw !== 'object') return { ok: true, value: null as StoreContact | null }

    const districts = Array.isArray(raw.deliveryDistricts)
      ? raw.deliveryDistricts.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
      : []

    return {
      ok: true,
      value: {
        email: typeof raw.email === 'string' ? raw.email : '',
        address: typeof raw.address === 'string' ? raw.address : '',
        phone: typeof raw.phone === 'string' ? raw.phone : '',
        companyName: typeof raw.companyName === 'string' ? raw.companyName : '',
        map_iframe:
          typeof raw.map_iframe === 'string' && raw.map_iframe.trim()
            ? raw.map_iframe.trim()
            : null,
        facebook: typeof raw.facebook === 'string' && raw.facebook.trim() ? raw.facebook.trim() : null,
        instagram: typeof raw.instagram === 'string' && raw.instagram.trim() ? raw.instagram.trim() : null,
        whatsapp: typeof raw.whatsapp === 'string' && raw.whatsapp.trim() ? raw.whatsapp.trim() : null,
        telegram: typeof raw.telegram === 'string' && raw.telegram.trim() ? raw.telegram.trim() : null,
        workingHours:
          raw.workingHours && typeof raw.workingHours === 'object'
            ? (raw.workingHours as { daily?: string; deliveryDuration?: string })
            : null,
        deliveryDuration:
          raw.workingHours &&
          typeof raw.workingHours === 'object' &&
          typeof (raw.workingHours as { deliveryDuration?: unknown }).deliveryDuration === 'string' &&
          (raw.workingHours as { deliveryDuration: string }).deliveryDuration.trim()
            ? (raw.workingHours as { deliveryDuration: string }).deliveryDuration.trim()
            : '35-50 րոպե',
        freeDeliveryThreshold: Number(raw.freeDeliveryThreshold ?? 0),
        deliveryFee: Number(raw.deliveryFee ?? 0),
        defaultDeliveryDistrict:
          typeof raw.defaultDeliveryDistrict === 'string' ? raw.defaultDeliveryDistrict : '',
        deliveryDistricts: districts,
      } satisfies StoreContact,
    }
  }

  if (typeof window === 'undefined') {
    const result = await ssrFetchCached(
      'contact',
      SSR_CACHE_TTL_MS,
      load,
      (r) => r.ok && r.value !== null,
      'global',
    )
    return result.value
  }
  return clientFetchCached('contact', 5 * 60_000, load, { fallbackToLastGood: true })
}

export async function fetchAboutSettings(): Promise<AboutInfo | null> {
  const load = async () => {
    const res = await apiGetResult<{ data?: AboutInfo }>('/about-settings')
    if (!res.ok) return { ok: false, value: null as AboutInfo | null }
    return { ok: true, value: res.data?.data ?? null }
  }

  if (typeof window === 'undefined') {
    const result = await ssrFetchCached(
      'about-settings',
      SSR_CACHE_TTL_MS,
      load,
      (r) => r.ok,
      'global',
    )
    return result.value
  }
  return clientFetchCached('about-settings', 5 * 60_000, load, { fallbackToLastGood: true })
}

export async function fetchSiteSettings(): Promise<SiteSettingsData | null> {
  const load = async () => {
    const res = await apiGetResult<{ data?: SiteSettingsData }>('/site-settings')
    if (!res.ok) return { ok: false, value: null as SiteSettingsData | null }
    return { ok: true, value: res.data?.data ?? null }
  }

  if (typeof window === 'undefined') {
    const result = await ssrFetchCached(
      'site-settings',
      SSR_CACHE_TTL_MS,
      load,
      (r) => r.ok && r.value !== null,
      'global',
    )
    return result.value
  }
  return clientFetchCached('site-settings', 5 * 60_000, load, { fallbackToLastGood: true })
}

export async function loadRootLayoutData() {
  const [categories, contact, siteSettings] = await Promise.all([
    fetchCategories(),
    fetchContact(),
    fetchSiteSettings(),
  ])
  const turnstileEnabled =
    typeof siteSettings?.turnstileEnabled === 'boolean' ? siteSettings.turnstileEnabled : null
  return {
    categories,
    contact,
    logoUrl: getSiteLogoUrl(siteSettings),
    siteImages: getSiteImages(siteSettings),
    turnstileEnabled,
    turnstileSiteKey:
      turnstileEnabled === true && typeof siteSettings?.turnstileSiteKey === 'string'
        ? siteSettings.turnstileSiteKey.trim() || null
        : null,
  }
}

export async function loadHomeData() {
  const [products, deals, promoBanners, heroSlides] = await Promise.all([
    fetchHomeProducts(),
    fetchDealsOfTheDay(),
    fetchPromoBanners(),
    fetchHeroSlides(),
  ])
  return { products, deals, promoBanners, heroSlides }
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

  // Never pass a per-caller AbortSignal into shared SSR/CSR fetches so one
  // disconnected client cannot poison coalesced concurrent requests.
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

export const getRootLayoutDataFn = createServerFn({ method: 'GET' }).handler(() =>
  loadRootLayoutData(),
)

export const getHomeDataFn = createServerFn({ method: 'GET' }).handler(() =>
  loadHomeData(),
)

export const getCatalogProductsFn = createServerFn({ method: 'GET' }).handler(async () => ({
  products: await fetchHomeProducts(),
}))

export const getShopProductsFn = createServerFn({ method: 'GET' })
  .validator((input?: ProductFilter) => input ?? {})
  .handler(({ data }) => loadShopProducts(data))

export const getProductDetailFn = createServerFn({ method: 'GET' })
  .validator((input: { id: string }) => input)
  .handler(({ data }) => loadProductDetail(data.id))
