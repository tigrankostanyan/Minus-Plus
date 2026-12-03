import { brotliCompress, constants, gzip } from 'node:zlib'
import { promisify } from 'node:util'

const gzipAsync = promisify(gzip)
const brotliAsync = promisify(brotliCompress)
const BROTLI_OPTS = {
  params: {
    [constants.BROTLI_PARAM_QUALITY]: 4,
  },
}

interface H3EventLike {
  req: Request
}

interface CachedHtmlEntry {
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

function extractSecurityHeaders(headers: Headers): Array<[string, string]> {
  const result: Array<[string, string]> = []
  for (const name of PRESERVED_SECURITY_HEADERS) {
    const val = headers.get(name)
    if (val) result.push([name, val])
  }
  return result
}

const MAX_CACHE_ENTRIES = 300
const FRESH_TTL_MS = 30_000
const STALE_TTL_MS = 5 * 60_000
const htmlLruCache = new Map<string, CachedHtmlEntry>()
const inFlightSsr = new Map<string, Promise<CachedHtmlEntry | null>>()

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

function normalizeCacheSearch(reqUrl: URL): string {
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

function bufferToZeroCopyView(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
}

function buildCachedResponse(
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

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/'
  return pathname.replace(/\/+$/, '') || '/'
}

function getCacheableRouteType(rawPathname: string): 'public' | 'private' | null {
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

function getCachedEntry(key: string): { entry: CachedHtmlEntry; isStale: boolean } | null {
  const entry = htmlLruCache.get(key)
  if (!entry) return null
  const now = Date.now()
  if (entry.staleUntil <= now) {
    htmlLruCache.delete(key)
    return null
  }
  // Refresh LRU recency
  htmlLruCache.delete(key)
  htmlLruCache.set(key, entry)
  return { entry, isStale: entry.freshUntil <= now }
}

function setCachedEntry(key: string, entry: CachedHtmlEntry): void {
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

function absolutizeSeoUrls(html: string, origin: string): string {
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

export default async function compressHtmlMiddleware(
  event: H3EventLike,
  next: () => Promise<Response | undefined>,
) {
  const reqUrl = new URL(event.req.url)
  const normalizedPathname = normalizePathname(reqUrl.pathname)
  const isHttps =
    reqUrl.protocol === 'https:' ||
    (event.req.headers.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase() ===
      'https'
  const routeType = getCacheableRouteType(normalizedPathname)
  const ae = event.req.headers.get('accept-encoding') || ''
  const useBr = ae.includes('br')
  const useGzip = !useBr && ae.includes('gzip')
  const encodingKey: 'br' | 'gzip' | 'raw' = useBr ? 'br' : useGzip ? 'gzip' : 'raw'

  const cookieHeader = event.req.headers.get('cookie') || ''
  const isFreeTextShopSearch =
    normalizedPathname === '/shop' && Boolean(reqUrl.searchParams.get('q')?.trim())
  const canUseCache =
    event.req.method === 'GET' &&
    routeType === 'public' &&
    !isFreeTextShopSearch &&
    !cookieHeader.includes('session_token=') &&
    reqUrl.searchParams.get('fresh') !== '1'

  let trustedHost = reqUrl.host
  if (process.env.SITE_URL) {
    try {
      trustedHost = new URL(process.env.SITE_URL).host
    } catch {
      trustedHost = reqUrl.host
    }
  }
  const normalizedSearch = normalizeCacheSearch(reqUrl)
  const cacheKey = `${isHttps ? 'https' : 'http'}:${trustedHost}:${encodingKey}:${normalizedPathname}${normalizedSearch}`

  const renderAndCache = async (): Promise<{
    entry: CachedHtmlEntry | null
    response?: Response
  }> => {
    const res = await next()
    if (!(res instanceof Response)) {
      return { entry: null, response: res }
    }

    const ct = res.headers.get('content-type') || ''
    if (!ct.includes('text/html') || res.headers.get('content-encoding')) {
      return { entry: null, response: res }
    }

    const siteOrigin = (
      process.env.SITE_URL || `${isHttps ? 'https:' : reqUrl.protocol}//${trustedHost}`
    ).replace(/\/+$/, '')

    let rawText = await res.text()
    if (rawText.includes('canonical') || rawText.includes('og:image') || rawText.includes('twitter:image')) {
      rawText = absolutizeSeoUrls(rawText, siteOrigin)
    }
    const raw = Buffer.from(rawText, 'utf8')

    const headers = new Headers(res.headers)
    if (isHttps) {
      headers.set('cross-origin-opener-policy', 'same-origin-allow-popups')
    }
    if (routeType === 'public') {
      headers.set('cache-control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=300')
    } else if (routeType === 'private') {
      headers.set('cache-control', 'no-store')
    }

    const now = Date.now()
    if ((!useBr && !useGzip) || raw.byteLength < 1024) {
      headers.set('content-length', String(raw.byteLength))
      headers.delete('transfer-encoding')
      let entry: CachedHtmlEntry | null = null
      if (canUseCache && res.status === 200) {
        headers.set('x-ssr-cache', 'MISS')
        entry = {
          body: raw,
          contentType: ct,
          contentEncoding: null,
          status: res.status,
          securityHeaders: extractSecurityHeaders(headers),
          freshUntil: now + FRESH_TTL_MS,
          staleUntil: now + STALE_TTL_MS,
        }
        setCachedEntry(cacheKey, entry)
      }
      return {
        entry,
        response: new Response(bufferToZeroCopyView(raw), {
          status: res.status,
          statusText: res.statusText,
          headers,
        }),
      }
    }

    const compressed = useBr ? await brotliAsync(raw, BROTLI_OPTS) : await gzipAsync(raw)
    const contentEncoding: 'br' | 'gzip' = useBr ? 'br' : 'gzip'
    headers.set('content-encoding', contentEncoding)
    headers.set('content-length', String(compressed.byteLength))
    headers.delete('transfer-encoding')
    headers.append('vary', 'Accept-Encoding')

    let entry: CachedHtmlEntry | null = null
    if (canUseCache && res.status === 200) {
      headers.set('x-ssr-cache', 'MISS')
      entry = {
        body: compressed,
        contentType: ct,
        contentEncoding,
        status: res.status,
        securityHeaders: extractSecurityHeaders(headers),
        freshUntil: now + FRESH_TTL_MS,
        staleUntil: now + STALE_TTL_MS,
      }
      setCachedEntry(cacheKey, entry)
    }

    return {
      entry,
      response: new Response(bufferToZeroCopyView(compressed), {
        status: res.status,
        statusText: res.statusText,
        headers,
      }),
    }
  }

  if (canUseCache) {
    const hit = getCachedEntry(cacheKey)
    if (hit) {
      if (hit.isStale && !inFlightSsr.has(cacheKey)) {
        const bgRefresh = renderAndCache()
          .then((r) => r.entry)
          .catch(() => null)
          .finally(() => {
            inFlightSsr.delete(cacheKey)
          })
        inFlightSsr.set(cacheKey, bgRefresh)
      }
      return buildCachedResponse(hit.entry, hit.isStale ? 'STALE' : 'HIT')
    }
    const existing = inFlightSsr.get(cacheKey)
    if (existing) {
      const coalesced = await existing
      if (coalesced) {
        return buildCachedResponse(coalesced, 'HIT')
      }
    }
  }

  let resolveInFlight: ((entry: CachedHtmlEntry | null) => void) | null = null
  if (canUseCache && !inFlightSsr.has(cacheKey)) {
    const promise = new Promise<CachedHtmlEntry | null>((resolve) => {
      resolveInFlight = resolve
    })
    inFlightSsr.set(cacheKey, promise)
  }

  let settled = false
  const settleInFlight = (entry: CachedHtmlEntry | null) => {
    if (settled) return
    settled = true
    if (resolveInFlight) {
      inFlightSsr.delete(cacheKey)
      resolveInFlight(entry)
    }
  }

  try {
    const { entry, response } = await renderAndCache()
    settleInFlight(entry)
    return response
  } catch (err) {
    settleInFlight(null)
    throw err
  }
}
