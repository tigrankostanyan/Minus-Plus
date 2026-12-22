interface H3EventLike {
  req: Request
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

const SITEMAP_CACHE_TTL_MS = 5 * 60 * 1000
let cachedSitemap: { origin: string; xml: string; expiresAt: number } | null = null
let inFlightSitemap: Promise<string> | null = null

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const headers: Record<string, string> = { 'User-Agent': 'PlusMinus-Web-SSR/1.0' }
    const secret = process.env.INTERNAL_SSR_SECRET?.trim()
    if (secret) headers['X-Internal-SSR-Secret'] = secret
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export default async function sitemapXmlHandler(event: H3EventLike) {
  const url = new URL(event.req.url)
  const configuredSiteUrl = process.env.SITE_URL?.trim()
  const rawFwdProto = (event.req.headers.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
  const proto =
    rawFwdProto === 'http' || rawFwdProto === 'https'
      ? `${rawFwdProto}:`
      : url.protocol
  const origin = (configuredSiteUrl || `${proto}//${url.host}`).replace(/\/+$/, '')

  const now = Date.now()
  if (cachedSitemap && cachedSitemap.origin === origin && cachedSitemap.expiresAt > now) {
    return new Response(cachedSitemap.xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=600, stale-while-revalidate=3600',
      },
    })
  }

  if (!inFlightSitemap) {
    const apiBase = `${(process.env.API_PROXY_TARGET || 'http://127.0.0.1:3300').replace(/\/+$/, '')}/api/v1`
    inFlightSitemap = (async () => {
      try {
        const [catsRes, prodsRes] = await Promise.all([
          fetchJson<{ categories?: Array<{ slug: string }> }>(`${apiBase}/categories`),
          fetchJson<{ products?: Array<{ id: string; slug?: string; updatedAt?: string }> }>(
            `${apiBase}/products/sitemap`,
          ),
        ])

        const entries: Array<{ loc: string; lastmod?: string; changefreq: string; priority: string }> = [
          { loc: `${origin}/`, changefreq: 'daily', priority: '1.0' },
          { loc: `${origin}/shop`, changefreq: 'daily', priority: '0.9' },
          { loc: `${origin}/delivery`, changefreq: 'weekly', priority: '0.7' },
          { loc: `${origin}/about`, changefreq: 'monthly', priority: '0.7' },
          { loc: `${origin}/contact`, changefreq: 'monthly', priority: '0.6' },
        ]

        for (const cat of catsRes?.categories ?? []) {
          if (cat?.slug) {
            entries.push({
              loc: `${origin}/shop?category=${encodeURIComponent(cat.slug)}`,
              changefreq: 'daily',
              priority: '0.8',
            })
          }
        }

        for (const prod of prodsRes?.products ?? []) {
          const id = prod?.slug || prod?.id
          if (!id) continue
          entries.push({
            loc: `${origin}/product/${encodeURIComponent(id)}`,
            ...(prod.updatedAt ? { lastmod: String(prod.updatedAt).slice(0, 10) } : {}),
            changefreq: 'weekly',
            priority: '0.7',
          })
        }

        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...entries.map(
            (u) =>
              `  <url><loc>${escapeXml(u.loc)}</loc>${
                u.lastmod ? `<lastmod>${escapeXml(u.lastmod)}</lastmod>` : ''
              }<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`,
          ),
          '</urlset>',
        ].join('\n')

        cachedSitemap = { origin, xml, expiresAt: Date.now() + SITEMAP_CACHE_TTL_MS }
        return xml
      } finally {
        inFlightSitemap = null
      }
    })()
  }

  const xml = await inFlightSitemap
  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600, stale-while-revalidate=3600',
    },
  })
}
