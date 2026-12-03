interface H3EventLike {
  req: Request
}

export default function robotsTxtHandler(event: H3EventLike) {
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
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /cart',
    'Disallow: /wishlist',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n')

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': configuredSiteUrl
        ? 'public, max-age=3600'
        : 'private, max-age=60',
    },
  })
}
