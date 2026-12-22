export const IMAGE_WIDTHS = {
  thumb: 160,
  card: 480,
  promoMobile: 480,
  heroMobile: 640,
  banner: 1400,
  gallery: 900,
  zoom: 1400,
} as const

export function optimizeImageUrl(url: string, width?: number, _quality = 80): string {
  if (!url) return ''
  if (width && width <= 160 && url.includes('/images/products/large/')) {
    return url.replace('/images/products/large/', '/images/products/thumb/')
  }
  if (width && width <= 480 && url.includes('/images/products/large/')) {
    return url.replace('/images/products/large/', '/images/products/small/')
  }
  if (width && width <= 640 && url.includes('/images/hero_slides/large/')) {
    return url.replace('/images/hero_slides/large/', '/images/hero_slides/small/')
  }
  if (width && width <= 600 && url.includes('/images/deals/large/')) {
    return url.replace('/images/deals/large/', '/images/deals/small/')
  }
  if (width && width <= 600 && url.includes('/images/promo_banners/large/')) {
    return url.replace('/images/promo_banners/large/', '/images/promo_banners/small/')
  }
  return url
}

export function getProductCardSrcSet(url: string): string | undefined {
  if (!url || !url.includes('/images/products/large/')) return undefined
  const thumb = url.replace('/images/products/large/', '/images/products/thumb/')
  const small = url.replace('/images/products/large/', '/images/products/small/')
  return `${thumb} 160w, ${small} 400w`
}

export function getPromoBannerSrcSet(url: string): string | undefined {
  if (!url || !url.includes('/images/promo_banners/large/')) return undefined
  const small = url.replace('/images/promo_banners/large/', '/images/promo_banners/small/')
  return `${small} 480w, ${url} 1400w`
}
