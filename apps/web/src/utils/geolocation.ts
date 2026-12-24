import type { OrderLocation } from '~/types/shop'

interface NominatimAddress {
  city?: string
  town?: string
  village?: string
  hamlet?: string
  municipality?: string
  road?: string
  house_number?: string
}

interface NominatimResponse {
  display_name?: string
  address?: NominatimAddress
}

export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat},${lng}&t=h&z=18`
}

export function buildOsmEmbedUrl(lat: number, lng: number): string {
  const minLng = (lng - 0.003).toFixed(6)
  const minLat = (lat - 0.002).toFixed(6)
  const maxLng = (lng + 0.003).toFixed(6)
  const maxLat = (lat + 0.002).toFixed(6)
  const bbox = `${minLng},${minLat},${maxLng},${maxLat}`
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat},${lng}`
}

const GEOCODE_CACHE_MAX = 40
const GEOCODE_CACHE_TTL_MS = 10 * 60_000
const geocodeCache = new Map<string, { value: string | null; expiresAt: number }>()
const geocodeInFlight = new Map<string, Promise<string | null>>()

export async function reverseGeocode(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<string | null> {
  if (signal?.aborted) return null

  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`
  const cached = geocodeCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value
  }

  let sharedPromise = geocodeInFlight.get(cacheKey)
  if (!sharedPromise) {
    sharedPromise = (async () => {
      const timeoutController = new AbortController()
      const timeoutId = setTimeout(() => timeoutController.abort(), 6000)
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=hy,ru,en`
        const response = await fetch(url, {
          signal: timeoutController.signal,
          headers: { Accept: 'application/json' },
        })
        if (!response.ok) return null

        const data = (await response.json()) as NominatimResponse
        let resolved: string | null = null
        const addr = data.address
        if (addr) {
          const locality =
            addr.city || addr.town || addr.village || addr.hamlet || addr.municipality
          const concise = [locality, addr.road, addr.house_number]
            .filter((part): part is string => Boolean(part && part.trim()))
            .join(', ')
          if (concise) resolved = concise
        }

        if (!resolved && typeof data.display_name === 'string' && data.display_name.trim()) {
          const fallback = data.display_name
            .split(',')
            .slice(0, 3)
            .map((part) => part.trim())
            .filter(Boolean)
            .join(', ')
          if (fallback) resolved = fallback
        }

        if (resolved) {
          if (geocodeCache.size >= GEOCODE_CACHE_MAX) {
            const oldest = geocodeCache.keys().next().value
            if (oldest !== undefined) geocodeCache.delete(oldest)
          }
          geocodeCache.set(cacheKey, { value: resolved, expiresAt: Date.now() + GEOCODE_CACHE_TTL_MS })
        }
        return resolved
      } catch {
        return null
      } finally {
        clearTimeout(timeoutId)
        geocodeInFlight.delete(cacheKey)
      }
    })()
    geocodeInFlight.set(cacheKey, sharedPromise)
  }

  if (!signal) return sharedPromise
  return new Promise<string | null>((resolve) => {
    const onAbort = () => resolve(null)
    if (signal.aborted) {
      resolve(null)
      return
    }
    signal.addEventListener('abort', onAbort, { once: true })
    sharedPromise!.then(
      (val) => {
        signal.removeEventListener('abort', onAbort)
        resolve(val)
      },
      () => {
        signal.removeEventListener('abort', onAbort)
        resolve(null)
      },
    )
  })
}

export async function requestCurrentLocation(
  signal?: AbortSignal,
): Promise<{ ok: true; location: OrderLocation } | { ok: false; error: string }> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return { ok: false, error: 'Ձեր բրաուզերը չի աջակցում գտնվելու վայրի որոշմանը։' }
  }

  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return {
      ok: false,
      error: 'Գտնվելու վայրի որոշումը աշխատում է միայն անվտանգ (HTTPS կամ localhost) կապով։',
    }
  }

  if (signal?.aborted) {
    return { ok: false, error: 'Գործողությունը չեղարկվեց։' }
  }

  const getPos = (highAccuracy: boolean, timeoutMs: number) =>
    new Promise<GeolocationPosition>((resolve, reject) => {
      if (signal?.aborted) {
        reject({ code: 0, aborted: true })
        return
      }
      const onAbort = () => reject({ code: 0, aborted: true })
      signal?.addEventListener('abort', onAbort, { once: true })

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          signal?.removeEventListener('abort', onAbort)
          resolve(pos)
        },
        (err) => {
          signal?.removeEventListener('abort', onAbort)
          reject(err)
        },
        {
          enableHighAccuracy: highAccuracy,
          timeout: timeoutMs,
          maximumAge: highAccuracy ? 60000 : 300000,
        },
      )
    })

  try {
    let position: GeolocationPosition
    try {
      position = await getPos(true, 7000)
    } catch (firstErr) {
      const code = (firstErr as { code?: number; aborted?: boolean } | null)?.code
      const aborted = (firstErr as { aborted?: boolean } | null)?.aborted
      if (aborted || signal?.aborted || code === 1) {
        throw firstErr
      }
      // Desktop/Mac devices without hardware GPS often fail or time out on highAccuracy=true;
      // fall back to Wi-Fi/network positioning.
      position = await getPos(false, 10000)
    }

    const lat = Number(position.coords.latitude.toFixed(6))
    const lng = Number(position.coords.longitude.toFixed(6))
    const accuracy = Number.isFinite(position.coords.accuracy)
      ? Math.round(position.coords.accuracy)
      : undefined
    const mapsUrl = buildGoogleMapsUrl(lat, lng)
    const resolved = await reverseGeocode(lat, lng, signal)

    return {
      ok: true,
      location: {
        lat,
        lng,
        accuracy,
        mapsUrl,
        resolvedAddress: resolved ?? undefined,
      },
    }
  } catch (err) {
    const geoErr = err as { code?: number; aborted?: boolean } | null
    if (geoErr?.aborted || signal?.aborted) {
      return { ok: false, error: 'Գործողությունը չեղարկվեց։' }
    }
    switch (geoErr?.code) {
      case 1:
        return {
          ok: false,
          error:
            'Գտնվելու վայրի հասանելիությունը մերժված է։ Թույլատրեք բրաուզերի կարգավորումներից կամ մուտքագրեք հասցեն ձեռքով։',
        }
      case 2:
        return {
          ok: false,
          error: 'Չհաջողվեց որոշել գտնվելու վայրը։ Ստուգեք սարքի GPS-ը։',
        }
      case 3:
        return {
          ok: false,
          error: 'Գտնվելու վայրի որոշման ժամանակը սպառվեց։ Փորձեք կրկին։',
        }
      default:
        return {
          ok: false,
          error: 'Չհաջողվեց ստանալ գտնվելու վայրը։ Փորձեք կրկին։',
        }
    }
  }
}
