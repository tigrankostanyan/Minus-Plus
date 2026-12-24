import { API_BASE } from '~/lib/httpClient'
import type { StoreContact } from '~/types/shop'

export const DEFAULT_STORE_COORDS = { lat: 40.6175, lng: 43.965 }
export const DEFAULT_MAX_DELIVERY_DISTANCE_KM = 300
export const ROAD_DISTANCE_FALLBACK_FACTOR = 1.25
const EARTH_RADIUS_KM = 6371

export interface StoreCoords {
  lat: number
  lng: number
}

export interface ServerDeliveryQuote {
  distanceKm: number
  source: 'road' | 'estimate' | 'direct'
  feePerKm: number
  deliveryFee: number
  rawDeliveryFee: number
  freeDeliveryThreshold: number
  freeDeliveryMaxKm: number | null
  maxDeliveryDistanceKm: number
  isFree: boolean
  storeLat: number
  storeLng: number
}

export interface LocalDeliveryQuote {
  distanceKm: number
  feePerKm: number
  deliveryFee: number
  rawDeliveryFee: number
  isFree: boolean
  source: 'local'
}

export interface AddressSearchResult {
  label: string
  subtitle: string
  lat: number
  lng: number
}

interface NominatimSearchItem {
  display_name?: string
  lat?: string
  lon?: string
  name?: string
  address?: {
    city?: string
    town?: string
    village?: string
    hamlet?: string
    municipality?: string
    state?: string
    road?: string
    house_number?: string
  }
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180
}

export function getStoreCoords(contact: StoreContact | null): StoreCoords {
  const lat = Number(contact?.storeLat)
  const lng = Number(contact?.storeLng)
  if (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    contact?.storeLat !== undefined &&
    contact?.storeLat !== null &&
    contact?.storeLng !== undefined &&
    contact?.storeLng !== null
  ) {
    return { lat, lng }
  }
  return { ...DEFAULT_STORE_COORDS }
}

export function getDeliveryFeePerKm(contact: StoreContact | null): number {
  const raw = contact?.deliveryFeePerKm
  if (raw === undefined || raw === null) return 100
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 100
}

export function getMaxDeliveryDistanceKm(contact: StoreContact | null): number {
  const raw = contact?.maxDeliveryDistanceKm
  if (raw === undefined || raw === null) return DEFAULT_MAX_DELIVERY_DISTANCE_KM
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : DEFAULT_MAX_DELIVERY_DISTANCE_KM
}

export function getFreeDeliveryMaxKm(contact: StoreContact | null): number | null {
  const raw = contact?.freeDeliveryMaxKm
  if (raw === undefined || raw === null) return null
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1)
  const dLng = toRadians(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)))
  return EARTH_RADIUS_KM * c
}

export function roundDistanceKm(km: number): number {
  if (!Number.isFinite(km) || km <= 0 || km < 0.05) return 0
  return Math.max(0.1, Math.round(km * 10) / 10)
}

export function isFreeDeliveryEligible(params: {
  subtotal: number
  distanceKm: number
  freeThreshold: number
  freeMaxKm?: number | null
}): boolean {
  const sub = Number(params.subtotal) || 0
  const threshold = Number(params.freeThreshold) || 0
  if (sub <= 0 || threshold <= 0 || sub < threshold) return false
  const rawMax =
    params.freeMaxKm !== null && params.freeMaxKm !== undefined ? Number(params.freeMaxKm) : NaN
  const maxFreeKm = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : null
  if (maxFreeKm === null) return true
  return Math.max(0, roundDistanceKm(Number(params.distanceKm) || 0)) <= maxFreeKm
}

export function composeOrderDeliveryAddress(baseAddress: string, details: string): string {
  const base = String(baseAddress || '').trim().replace(/,+$/, '').trim()
  const extra = String(details || '').trim().replace(/^,+/, '').trim()
  if (!base) return extra
  if (!extra) return base
  if (base.toLowerCase().includes(extra.toLowerCase())) return base
  return `${base}, ${extra}`.slice(0, 500)
}

export function estimateLocalDeliveryQuote(params: {
  contact: StoreContact | null
  subtotal: number
  lat: number
  lng: number
}): LocalDeliveryQuote {
  const store = getStoreCoords(params.contact)
  const feePerKm = getDeliveryFeePerKm(params.contact)
  const freeThreshold = Math.max(0, Number(params.contact?.freeDeliveryThreshold ?? 0))
  const freeMaxKm = getFreeDeliveryMaxKm(params.contact)
  const directKm = haversineKm(store.lat, store.lng, params.lat, params.lng)
  const distanceKm = roundDistanceKm(directKm * ROAD_DISTANCE_FALLBACK_FACTOR)
  const rawDeliveryFee = Math.round(distanceKm * feePerKm)
  const sub = Number(params.subtotal) || 0
  const isFree = isFreeDeliveryEligible({
    subtotal: sub,
    distanceKm,
    freeThreshold,
    freeMaxKm,
  })
  const deliveryFee = sub <= 0 || isFree ? 0 : rawDeliveryFee
  return { distanceKm, feePerKm, deliveryFee, rawDeliveryFee, isFree, source: 'local' }
}

export async function fetchServerDeliveryQuote(params: {
  lat: number
  lng: number
  subtotal: number
  signal?: AbortSignal
}): Promise<{ ok: true; quote: ServerDeliveryQuote } | { ok: false; error: string }> {
  try {
    const sp = new URLSearchParams({
      lat: params.lat.toFixed(6),
      lng: params.lng.toFixed(6),
      subtotal: String(Math.max(0, Math.round(params.subtotal || 0))),
    })
    const res = await fetch(`${API_BASE}/orders/delivery-quote?${sp.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: params.signal,
    })
    const data = (await res.json().catch(() => null)) as {
      status?: string
      message?: string
      quote?: ServerDeliveryQuote
    } | null
    if (!res.ok || !data?.quote) {
      return {
        ok: false,
        error: data?.message || 'Չհաջողվեց հաշվարկել առաքման արժեքը։',
      }
    }
    return { ok: true, quote: data.quote }
  } catch (err) {
    if ((err as { name?: string } | null)?.name === 'AbortError') {
      return { ok: false, error: '' }
    }
    return { ok: false, error: 'Չհաջողվեց կապ հաստատել առաքման հաշվարկի հետ։' }
  }
}

const SEARCH_CACHE_MAX = 30
const SEARCH_CACHE_TTL_MS = 5 * 60_000
const searchCache = new Map<string, { items: AddressSearchResult[]; expiresAt: number }>()

function formatSearchItem(item: NominatimSearchItem): AddressSearchResult | null {
  const lat = Number(item.lat)
  const lng = Number(item.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  const addr = item.address
  const locality = addr?.city || addr?.town || addr?.village || addr?.hamlet || addr?.municipality
  const roadPart = [addr?.road, addr?.house_number].filter(Boolean).join(' ')
  const label =
    [locality, roadPart].filter(Boolean).join(', ') ||
    item.name?.trim() ||
    (item.display_name || '')
      .split(',')
      .slice(0, 2)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ')
  if (!label) return null
  const subtitle = (item.display_name || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && !label.includes(s))
    .slice(0, 2)
    .join(', ')
  return {
    label,
    subtitle: subtitle || addr?.state || '',
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  }
}

export async function searchAddresses(
  query: string,
  signal?: AbortSignal,
): Promise<AddressSearchResult[]> {
  const trimmed = query.trim()
  if (trimmed.length < 3 || signal?.aborted) return []
  const cacheKey = trimmed.toLowerCase()
  const cached = searchCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.items

  try {
    const sp = new URLSearchParams({
      format: 'jsonv2',
      addressdetails: '1',
      countrycodes: 'am',
      limit: '5',
      'accept-language': 'hy,ru,en',
      q: trimmed,
    })
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${sp.toString()}`, {
      signal,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return []
    const data = (await res.json()) as NominatimSearchItem[]
    if (!Array.isArray(data)) return []
    const items = data.map(formatSearchItem).filter((x): x is AddressSearchResult => x !== null)
    if (searchCache.size >= SEARCH_CACHE_MAX) {
      const oldest = searchCache.keys().next().value
      if (oldest !== undefined) searchCache.delete(oldest)
    }
    searchCache.set(cacheKey, { items, expiresAt: Date.now() + SEARCH_CACHE_TTL_MS })
    return items
  } catch {
    return []
  }
}
