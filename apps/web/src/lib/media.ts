const MEDIA_BASE = ((import.meta.env.VITE_MEDIA_BASE as string | undefined) ?? '').replace(
  /\/+$/,
  '',
)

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

export function getSiteLogoUrl(
  siteSettings?: { logo_url?: string | null; files?: FileItem[] | null } | null,
): string | null {
  const file = pickFile(siteSettings?.files, 'logo_img')
  if (file?.name && file?.ext) {
    const cleanExt = file.ext.startsWith('.') ? file.ext.slice(1) : file.ext
    const path = `/images/logo/${file.name}.${cleanExt}`
    return MEDIA_BASE ? `${MEDIA_BASE}${path}` : path
  }
  const externalUrl = siteSettings?.logo_url?.trim()
  return externalUrl || null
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
