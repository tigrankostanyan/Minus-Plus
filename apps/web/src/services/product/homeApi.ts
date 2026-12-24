import type { Category, DealItem, HeroSlide, Product, PromoBannerItem } from '~/types/shop'
import { filterPublishedCategories } from '~/utils/promoTargets'
import { clientFetchCached, SSR_CACHE_TTL_MS, ssrFetchCached } from './cache'
import { apiGetResult } from './http'
import {
  hydrateDeal,
  hydrateHeroSlide,
  hydratePromoBanner,
  slimProductForList,
} from './mappers'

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
    return { ok: true, value: filterPublishedCategories(res.data.categories) }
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

export async function loadHomeData() {
  const [products, deals, promoBanners, heroSlides] = await Promise.all([
    fetchHomeProducts(),
    fetchDealsOfTheDay(),
    fetchPromoBanners(),
    fetchHeroSlides(),
  ])
  return { products, deals, promoBanners, heroSlides }
}
