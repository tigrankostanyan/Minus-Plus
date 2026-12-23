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
  const variants = Array.isArray(raw.variants)
    ? raw.variants.map((v) => {
        const indices = Array.isArray(v.slideIndices)
          ? v.slideIndices
          : typeof v.slideIndex === 'number'
            ? [v.slideIndex]
            : []
        const fromSlides = indices.map((i) => mergedGallery[i]).filter(Boolean)
        const primary =
          fromSlides[0] ||
          (Array.isArray(v.images) && v.images[0]) ||
          v.image ||
          mainUrl
        const images =
          fromSlides.length > 0
            ? fromSlides
            : Array.isArray(v.images) && v.images.length > 0
              ? v.images
              : primary
                ? [primary]
                : []
        return {
          ...v,
          image: primary,
          images,
        }
      })
    : undefined
  const { files: _files, ...rest } = raw
  return {
    ...rest,
    image: mainUrl,
    gallery: mergedGallery,
    ...(variants ? { variants } : {}),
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
