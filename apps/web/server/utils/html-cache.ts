export interface CachedHtmlEntry {
  body: Buffer
  contentType: string
  contentEncoding: 'br' | 'gzip' | null
  status: number
  securityHeaders: Array<[string, string]>
  freshUntil: number
  staleUntil: number
}

const PRESERVED_SECURITY_HEADERS = [
  'content-security-policy',
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
  'strict-transport-security',
  'cross-origin-opener-policy',
  'x-permitted-cross-domain-policies',
] as const

export const FRESH_TTL_MS = 30_000
export const STALE_TTL_MS = 5 * 60_000

const MAX_CACHE_ENTRIES = 300
const htmlLruCache = new Map<string, CachedHtmlEntry>()
export const inFlightSsr = new Map<string, Promise<CachedHtmlEntry | null>>()

const ALLOWED_SHOP_QUERY_KEYS = new Set([
  'category',
  'subcategory',
  'q',
  'maxPrice',
  'tags',
  'tab',
  'sort',
  'page',
])

export function extractSecurityHeaders(headers: Headers): Array<[string, string]> {
  const result: Array<[string, string]> = []
  for (const name of PRESERVED_SECURITY_HEADERS) {
    const val = headers.get(name)
    if (val) result.push([name, val])
  }
  return result
}

export function normalizeCacheSearch(reqUrl: URL): string {
  if (reqUrl.pathname !== '/shop') return ''
  const entries: Array<[string, string]> = []
  for (const [k, v] of reqUrl.searchParams.entries()) {
    if (ALLOWED_SHOP_QUERY_KEYS.has(k) && v.trim()) {
      entries.push([k, v.trim()])
    }
  }
  if (entries.length === 0) return ''
  entries.sort(([a], [b]) => a.localeCompare(b))
  return `?${new URLSearchParams(entries).toString()}`
}

export function bufferToZeroCopyView(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
}

export function buildCachedResponse(
  hit: CachedHtmlEntry,
  cacheHeader: 'HIT' | 'STALE' | 'MISS',
): Response {
  const headers = new Headers()
  for (const [name, value] of hit.securityHeaders) {
    headers.set(name, value)
  }
  headers.set('content-type', hit.contentType)
  headers.set('content-length', String(hit.body.byteLength))
  if (hit.contentEncoding) {
    headers.set('content-encoding', hit.contentEncoding)
    headers.set('vary', 'Accept-Encoding')
  }
  headers.set('cache-control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=300')
  headers.set('x-ssr-cache', cacheHeader)
  return new Response(bufferToZeroCopyView(hit.body), {
    status: hit.status,
    headers,
  })
}

export function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/'
  return pathname.replace(/\/+$/, '') || '/'
}

export function getCacheableRouteType(rawPathname: string): 'public' | 'private' | null {
  const pathname = normalizePathname(rawPathname)
  if (
    pathname === '/' ||
    pathname === '/shop' ||
    pathname === '/about' ||
    pathname === '/delivery' ||
    pathname.startsWith('/product/')
  ) {
    return 'public'
  }
  if (
    pathname.startsWith('/admin') ||
    pathname === '/cart' ||
    pathname === '/wishlist'
  ) {
    return 'private'
  }
  return null
}

export function getCachedEntry(key: string): { entry: CachedHtmlEntry; isStale: boolean } | null {
  const entry = htmlLruCache.get(key)
  if (!entry) return null
  const now = Date.now()
  if (entry.staleUntil <= now) {
    htmlLruCache.delete(key)
    return null
  }
  htmlLruCache.delete(key)
  htmlLruCache.set(key, entry)
  return { entry, isStale: entry.freshUntil <= now }
}

export function setCachedEntry(key: string, entry: CachedHtmlEntry): void {
  if (htmlLruCache.has(key)) {
    htmlLruCache.delete(key)
  } else if (htmlLruCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = htmlLruCache.keys().next().value
    if (oldestKey !== undefined) {
      htmlLruCache.delete(oldestKey)
    }
  }
  htmlLruCache.set(key, entry)
}

export function absolutizeSeoUrls(html: string, origin: string): string {
  let out = html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/\brel=["']canonical["']/i.test(tag)) return tag
    return tag.replace(/\bhref=["'](\/[^"']*)["']/i, `href="${origin}$1"`)
  })
  out = out.replace(/<meta\b[^>]*>/gi, (tag) => {
    if (!/\b(?:property|name)=["'](?:og:image|twitter:image)["']/i.test(tag)) return tag
    return tag.replace(/\bcontent=["'](\/[^"']*)["']/i, `content="${origin}$1"`)
  })
  return out
}
