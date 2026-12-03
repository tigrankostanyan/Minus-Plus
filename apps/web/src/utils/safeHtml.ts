const GOOGLE_MAPS_HOST_RE = /^(www\.|maps\.)?google\.com$/i
const GOOGLE_SHORT_HOST_RE = /^(maps\.app\.)?goo\.gl$/i

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

export function getSafeMapsUrl(
  rawUrl?: string | null,
  lat?: number | null,
  lng?: number | null,
): string | null {
  if (typeof rawUrl === 'string' && rawUrl.trim().length > 0 && rawUrl.trim().length <= 500) {
    try {
      const parsed = new URL(rawUrl.trim())
      if (
        parsed.protocol === 'https:' &&
        (GOOGLE_MAPS_HOST_RE.test(parsed.hostname) || GOOGLE_SHORT_HOST_RE.test(parsed.hostname))
      ) {
        return parsed.toString()
      }
    } catch {
      // Fall back to lat/lng coordinates when available.
    }
  }
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps?q=${lat},${lng}`
  }
  return null
}
