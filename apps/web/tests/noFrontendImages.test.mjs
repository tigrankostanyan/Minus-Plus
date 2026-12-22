import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  DEFAULT_BACKEND_SITE_IMAGES,
  getSiteImages,
  getSiteLogoUrl,
} from '../src/lib/media.ts'

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const IMAGE_EXTS = new Set(['.webp', '.png', '.jpg', '.jpeg', '.gif', '.avif', '.ico'])

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return []
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(full))
    } else {
      results.push(full)
    }
  }
  return results
}

test('No image files exist anywhere inside apps/web/src or apps/web/public', () => {
  const srcFiles = walkFiles(path.join(webRoot, 'src'))
  const publicFiles = walkFiles(path.join(webRoot, 'public'))
  const foundImages = [...srcFiles, ...publicFiles].filter((f) =>
    IMAGE_EXTS.has(path.extname(f).toLowerCase()),
  )
  assert.deepEqual(
    foundImages,
    [],
    `Frontend must not store images, found: ${foundImages.join(', ')}`,
  )
})

test('getSiteLogoUrl and getSiteImages resolve strictly per slot from backend /images/... URLs', () => {
  const settingsWithOnlyVan = {
    logo_url: null,
    files: [{ name_used: 'delivery_van_img', name: 'van-custom', ext: 'webp' }],
  }

  // delivery_van_img MUST NOT leak into logo_img
  assert.equal(getSiteLogoUrl(settingsWithOnlyVan), DEFAULT_BACKEND_SITE_IMAGES.logo)

  const resolved = getSiteImages(settingsWithOnlyVan)
  assert.equal(resolved.logo, '/images/logo/plus-minus-logo.webp')
  assert.equal(resolved.deliveryVan, '/images/logo/van-custom.webp')
  assert.equal(resolved.deliveryPromo, '/images/site/delivery-promo.webp')
  assert.equal(resolved.shopBanner, '/images/site/shop-banner.webp')
  assert.equal(resolved.shopBannerMobile, '/images/site/shop-banner-mobile.webp')
  assert.equal(resolved.ogDefault, '/images/site/og-default.jpg')
  assert.equal(resolved.favicon, '/images/site/favicon.png')

  // Every default URL points to backend /images/
  for (const url of Object.values(DEFAULT_BACKEND_SITE_IMAGES)) {
    assert.ok(url.startsWith('/images/'), `Expected backend /images/ path, got ${url}`)
  }
})
