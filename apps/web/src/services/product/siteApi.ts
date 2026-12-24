import { getSiteImages, getSiteLogoUrl } from '~/lib/media'
import type { AboutInfo, FaqItem, SiteSettingsData, StoreContact } from '~/types/shop'
import { clientFetchCached, SSR_CACHE_TTL_MS, ssrFetchCached } from './cache'
import { fetchCategories } from './homeApi'
import { apiGetResult } from './http'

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
        freeDeliveryMaxKm:
          raw.freeDeliveryMaxKm !== undefined &&
          raw.freeDeliveryMaxKm !== null &&
          Number.isFinite(Number(raw.freeDeliveryMaxKm)) &&
          Number(raw.freeDeliveryMaxKm) > 0
            ? Math.round(Number(raw.freeDeliveryMaxKm) * 10) / 10
            : null,
        maxDeliveryDistanceKm:
          raw.maxDeliveryDistanceKm !== undefined &&
          raw.maxDeliveryDistanceKm !== null &&
          Number.isFinite(Number(raw.maxDeliveryDistanceKm)) &&
          Number(raw.maxDeliveryDistanceKm) > 0
            ? Math.round(Number(raw.maxDeliveryDistanceKm))
            : 300,
        deliveryFee: Number(raw.deliveryFee ?? 0),
        deliveryFeePerKm:
          raw.deliveryFeePerKm !== undefined &&
          raw.deliveryFeePerKm !== null &&
          Number.isFinite(Number(raw.deliveryFeePerKm))
            ? Math.max(0, Math.round(Number(raw.deliveryFeePerKm)))
            : 100,
        storeLat:
          raw.storeLat !== undefined &&
          raw.storeLat !== null &&
          Number.isFinite(Number(raw.storeLat))
            ? Number(raw.storeLat)
            : 40.6175,
        storeLng:
          raw.storeLng !== undefined &&
          raw.storeLng !== null &&
          Number.isFinite(Number(raw.storeLng))
            ? Number(raw.storeLng)
            : 43.965,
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

export async function fetchFaqs(): Promise<FaqItem[]> {
  const load = async () => {
    const res = await apiGetResult<{ faqs?: Array<Record<string, unknown>> }>('/faq')
    if (!res.ok) return { ok: false, value: [] as FaqItem[] }
    const rawList = Array.isArray(res.data?.faqs) ? res.data.faqs : []
    const items: FaqItem[] = []
    for (const raw of rawList) {
      if (!raw || typeof raw !== 'object') continue
      const id = Number(raw.id)
      const question = typeof raw.question === 'string' ? raw.question.trim() : ''
      const answer = typeof raw.answer === 'string' ? raw.answer.trim() : ''
      if (!Number.isFinite(id) || id <= 0 || !question || !answer) continue
      const category =
        typeof raw.category === 'string' && raw.category.trim() ? raw.category.trim() : undefined
      items.push({ id, question, answer, ...(category ? { category } : {}) })
    }
    return { ok: true, value: items }
  }

  if (typeof window === 'undefined') {
    const result = await ssrFetchCached('faqs', SSR_CACHE_TTL_MS, load, (r) => r.ok, 'global')
    return result.value
  }
  return clientFetchCached('faqs', 5 * 60_000, load, { fallbackToLastGood: true })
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
