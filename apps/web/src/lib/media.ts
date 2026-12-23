import type { SiteImagesMap } from '~/types/shop'

const MEDIA_BASE = ((import.meta.env?.VITE_MEDIA_BASE as string | undefined) ?? '').replace(
  /\/+$/,
  '',
)

export type SiteImageSlot =
  | 'logo_img'
  | 'delivery_van_img'
  | 'delivery_promo_img'
  | 'shop_banner_img'
  | 'shop_banner_mobile_img'
  | 'og_image_img'
  | 'favicon_img'

function withMediaBase(path: string): string {
  return MEDIA_BASE ? `${MEDIA_BASE}${path}` : path
}

export const DEFAULT_BACKEND_SITE_IMAGES: SiteImagesMap = {
  logo: withMediaBase('/images/logo/plus-minus-logo.webp'),
  deliveryVan: withMediaBase('/images/site/delivery-van.webp'),
  deliveryPromo: withMediaBase('/images/site/delivery-promo.webp'),
  shopBanner: withMediaBase('/images/site/shop-banner.webp'),
  shopBannerMobile: withMediaBase('/images/site/shop-banner-mobile.webp'),
  ogDefault: withMediaBase('/images/site/og-default.jpg'),
  favicon: withMediaBase('/images/site/favicon.png'),
}

const SITE_IMAGE_SLOT_TO_KEY: Array<{ slot: SiteImageSlot; key: keyof SiteImagesMap }> = [
  { slot: 'logo_img', key: 'logo' },
  { slot: 'delivery_van_img', key: 'deliveryVan' },
  { slot: 'delivery_promo_img', key: 'deliveryPromo' },
  { slot: 'shop_banner_img', key: 'shopBanner' },
  { slot: 'shop_banner_mobile_img', key: 'shopBannerMobile' },
  { slot: 'og_image_img', key: 'ogDefault' },
  { slot: 'favicon_img', key: 'favicon' },
]

export function pickExactFile(
  files: FileItem[] | null | undefined,
  nameUsed: string,
): FileItem | undefined {
  if (!files || files.length === 0) return undefined
  return files.find((f) => f && f.name_used === nameUsed)
}

export type FileItem = {
  id?: number
  name: string
  ext: string
  name_used?: string
  sort?: number
}

export type MediaTable =
  | 'products'
  | 'categories'
  | 'subcategories'
  | 'deals'
  | 'promo_banners'
  | 'hero_slides'
  | 'about'

export function buildMediaUrl(
  table: MediaTable,
  file?: FileItem | null,
  size: 'large' | 'small' = 'large',
): string | null {
  if (!file?.name || !file?.ext) return null
  const cleanExt = file.ext.startsWith('.') ? file.ext.slice(1) : file.ext
  const path = `/images/${table}/${size}/${file.name}.${cleanExt}`
  return MEDIA_BASE ? `${MEDIA_BASE}${path}` : path
}

export function pickFile(
  files?: FileItem[] | null,
  nameUsed?: string,
): FileItem | undefined {
  if (!files || files.length === 0) return undefined
  if (nameUsed) {
    return files.find((f) => f.name_used === nameUsed) ?? files[0]
  }
  return files[0]
}

export function getProductImageUrl(
  files?: FileItem[] | null,
  size: 'large' | 'small' = 'large',
): string | null {
  return buildMediaUrl('products', pickFile(files, 'product_img'), size)
}

export function getProductGalleryUrls(
  files?: FileItem[] | null,
  size: 'large' | 'small' = 'large',
): string[] {
  if (!files || files.length === 0) return []
  const galleryFiles = files
    .filter((f) => f.name_used === 'product_gallery')
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
  const list = galleryFiles.length > 0 ? galleryFiles : files
  const urls: string[] = []
  for (const file of list) {
    const url = buildMediaUrl('products', file, size)
    if (url) urls.push(url)
  }
  return urls
}

export function getDealImageUrl(
  files?: FileItem[] | null,
  size: 'large' | 'small' = 'large',
): string | null {
  return buildMediaUrl('deals', pickFile(files, 'deal_img'), size)
}

export function getPromoBannerImageUrl(
  files?: FileItem[] | null,
  size: 'large' | 'small' = 'large',
): string | null {
  return buildMediaUrl('promo_banners', pickFile(files, 'promo_banner_img'), size)
}

export function getHeroSlideImageUrl(
  files?: FileItem[] | null,
  size: 'large' | 'small' = 'large',
): string | null {
  return buildMediaUrl('hero_slides', pickFile(files, 'hero_slide_img'), size)
}

export function getCategoryImageUrl(
  files?: FileItem[] | null,
  size: 'large' | 'small' = 'large',
): string | null {
  return buildMediaUrl('categories', pickFile(files, 'category_img'), size)
}

export function getSubcategoryImageUrl(
  files?: FileItem[] | null,
  size: 'large' | 'small' = 'large',
): string | null {
  return buildMediaUrl('subcategories', pickFile(files, 'subcategory_img'), size)
}

export function getSiteLogoUrl(
  siteSettings?: {
    logo_url?: string | null
    files?: FileItem[] | null
    siteImages?: Partial<SiteImagesMap>
  } | null,
): string {
  const file = pickExactFile(siteSettings?.files, 'logo_img')
  if (file?.name && file?.ext) {
    const cleanExt = file.ext.startsWith('.') ? file.ext.slice(1) : file.ext
    return withMediaBase(`/images/logo/${file.name}.${cleanExt}`)
  }
  const externalUrl = siteSettings?.logo_url?.trim()
  if (externalUrl) return externalUrl
  const serverResolved = siteSettings?.siteImages?.logo?.trim()
  if (serverResolved) return serverResolved
  return DEFAULT_BACKEND_SITE_IMAGES.logo
}

export function getSiteImages(
  siteSettings?: {
    logo_url?: string | null
    files?: FileItem[] | null
    siteImages?: Partial<SiteImagesMap>
  } | null,
): SiteImagesMap {
  const result: SiteImagesMap = { ...DEFAULT_BACKEND_SITE_IMAGES }
  for (const { slot, key } of SITE_IMAGE_SLOT_TO_KEY) {
    const file = pickExactFile(siteSettings?.files, slot)
    if (file?.name && file?.ext) {
      const cleanExt = file.ext.startsWith('.') ? file.ext.slice(1) : file.ext
      result[key] = withMediaBase(`/images/logo/${file.name}.${cleanExt}`)
      continue
    }
    if (slot === 'logo_img' && siteSettings?.logo_url?.trim()) {
      result[key] = siteSettings.logo_url.trim()
      continue
    }
    const serverUrl = siteSettings?.siteImages?.[key]?.trim()
    if (serverUrl) {
      result[key] = serverUrl
    }
  }
  return result
}

export function getAboutImageUrl(
  about?: { image_url?: string | null; files?: FileItem[] | null } | null,
  size: 'large' = 'large',
): string | null {
  const fileUrl = buildMediaUrl('about', pickFile(about?.files, 'about_img'), size)
  if (fileUrl) return fileUrl
  const externalUrl = about?.image_url?.trim()
  return externalUrl || null
}
