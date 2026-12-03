interface H3EventLike {
  req: Request
}

export default function robotsTxtHandler(event: H3EventLike) {
  const url = new URL(event.req.url)
  const fwdProto = (event.req.headers.get('x-forwarded-proto') || '').split(',')[0].trim()
  const fwdHost = (event.req.headers.get('x-forwarded-host') || '').split(',')[0].trim()
  const proto = fwdProto ? `${fwdProto}:` : url.protocol
  const host = fwdHost || url.host
  const origin = (process.env.SITE_URL || `${proto}//${host}`).replace(/\/+$/, '')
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
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
