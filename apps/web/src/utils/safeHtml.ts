const GOOGLE_MAPS_HOST_RE = /^(www\.|maps\.)?google\.com$/i
const GOOGLE_SHORT_HOST_RE = /^(maps\.app\.)?goo\.gl$/i
const OSM_HOST_RE = /^(www\.)?openstreetmap\.org$/i
const YANDEX_MAP_HOST_RE = /^(yandex\.(ru|com|am)|maps\.yandex\.(ru|com|am))$/i

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

const EMBEDDED_COORDS_RE = /^(?:loc:)?(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/i
const PATH_PLACE_COORDS_RE = /\/place\/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i
const PATH_AT_COORDS_RE = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/

function extractGoogleMapsCoords(parsed: URL): { lat: number; lng: number } | null {
  const q = parsed.searchParams.get('q') ?? parsed.searchParams.get('query')
  if (q) {
    const qMatch = q.trim().match(EMBEDDED_COORDS_RE)
    if (qMatch) {
      const lat = Number(qMatch[1])
      const lng = Number(qMatch[2])
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng }
    }
  }
  const placeMatch = parsed.pathname.match(PATH_PLACE_COORDS_RE)
  if (placeMatch) {
    const lat = Number(placeMatch[1])
    const lng = Number(placeMatch[2])
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng }
  }
  const atMatch = parsed.pathname.match(PATH_AT_COORDS_RE)
  if (atMatch) {
    const lat = Number(atMatch[1])
    const lng = Number(atMatch[2])
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng }
  }
  return null
}

export function getSafeMapsUrl(
  rawUrl?: string | null,
  lat?: number | null,
  lng?: number | null,
): string | null {
  const hasCoords =
    typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)

  if (typeof rawUrl === 'string' && rawUrl.trim().length > 0 && rawUrl.trim().length <= 500) {
    try {
      const parsed = new URL(rawUrl.trim())
      if (
        parsed.protocol === 'https:' &&
        (GOOGLE_MAPS_HOST_RE.test(parsed.hostname) || GOOGLE_SHORT_HOST_RE.test(parsed.hostname))
      ) {
        if (hasCoords) {
          const embedded = extractGoogleMapsCoords(parsed)
          if (
            embedded &&
            (Math.abs(embedded.lat - lat) > 0.001 || Math.abs(embedded.lng - lng) > 0.001)
          ) {
            return `https://www.google.com/maps?q=${lat},${lng}`
          }
        }
        return parsed.toString()
      }
    } catch {
      // Fall back to lat/lng coordinates when available.
    }
  }
  if (hasCoords) {
    return `https://www.google.com/maps?q=${lat},${lng}`
  }
  return null
}

/**
 * Validates and normalizes an admin-configured map URL into a safe HTTPS iframe embed URL.
 * Converts standard Google Maps links (e.g. `?q=lat,lng` or `/@lat,lng`) to `output=embed`.
 */
export function getSafeMapEmbedUrl(rawUrl?: string | null): string | null {
  if (typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!trimmed || trimmed.length > 500) return null

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:') return null

  if (OSM_HOST_RE.test(parsed.hostname)) {
    return parsed.pathname.startsWith('/export/embed.html') ? parsed.toString() : null
  }

  if (YANDEX_MAP_HOST_RE.test(parsed.hostname)) {
    return parsed.pathname.includes('map-widget') ? parsed.toString() : null
  }

  if (GOOGLE_MAPS_HOST_RE.test(parsed.hostname)) {
    if (parsed.pathname.startsWith('/maps/embed')) {
      return parsed.toString()
    }
    if (parsed.searchParams.get('output') === 'embed') {
      return parsed.toString()
    }
    const q = parsed.searchParams.get('q')
    if (q) {
      return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=15&output=embed`
    }
    const atMatch = parsed.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
    if (atMatch) {
      return `https://maps.google.com/maps?q=${atMatch[1]},${atMatch[2]}&z=15&output=embed`
    }
  }

  return null
}
