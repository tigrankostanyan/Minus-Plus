import {
  getDealImageUrl,
  getHeroSlideImageUrl,
  getProductGalleryUrls,
  getProductImageUrl,
  getPromoBannerImageUrl,
} from '~/lib/media'
import type { DealItem, HeroSlide, Product, PromoBannerItem } from '~/types/shop'

export function hydrateProduct(raw: Product): Product {
  const mainUrl = getProductImageUrl(raw.files, 'large') || raw.image || ''
  const galleryUrls = getProductGalleryUrls(raw.files, 'large')
  const mergedGallery =
    galleryUrls.length > 0
      ? mainUrl && !galleryUrls.includes(mainUrl)
        ? [mainUrl, ...galleryUrls]
        : galleryUrls
      : raw.gallery.length > 0
        ? raw.gallery
        : mainUrl
          ? [mainUrl]
          : []
  const { files: _files, ...rest } = raw
  return {
    ...rest,
    image: mainUrl,
    gallery: mergedGallery,
  }
}

export function slimProductForList(raw: Product): Product {
  const hydrated = hydrateProduct(raw)
  return {
    ...hydrated,
    description: '',
    specs: { weight: '', origin: '', shelfLife: '', storage: '' },
  }
}

export function hydrateDeal(raw: DealItem): DealItem {
  const { files: _files, ...rest } = raw
  return {
    ...rest,
    image: getDealImageUrl(raw.files, 'large') || raw.image || '',
  }
}

export function hydratePromoBanner(raw: PromoBannerItem): PromoBannerItem {
  const { files: _files, ...rest } = raw
  return {
    ...rest,
    image: getPromoBannerImageUrl(raw.files, 'large') || raw.image || '',
  }
}

export function hydrateHeroSlide(raw: HeroSlide): HeroSlide {
  const { files: _files, ...rest } = raw
  return {
    ...rest,
    image: getHeroSlideImageUrl(raw.files, 'large') || raw.image || '',
  }
}
