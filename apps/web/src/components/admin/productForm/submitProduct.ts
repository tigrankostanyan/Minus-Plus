import {
  createProduct,
  updateProduct,
  type AdminProduct,
} from '~/services/adminApi'
import type { ProductBadgeType } from '~/types/shop'
import { stockFieldError, STOCK_INTEGER_MESSAGE } from '~/utils/numberField'
import {
  slugifyArmenian,
  validateVariantSizePricing,
  type ProductSlideDraft,
} from './helpers'
import type { ProductVariantDraft } from './ProductVariantsSection'

export interface ProductSubmitValues {
  product: AdminProduct | null
  isEdit: boolean
  name: string
  sku: string
  slug: string
  categorySlug: string
  subcategorySlug: string
  hasSubcategories: boolean
  price: string
  discountPercent: string
  discountEndsAt: string
  unit: string
  producer: string
  stock: string
  isActive: boolean
  imageUrl: string
  badgeType: '' | ProductBadgeType
  badgeLabel: string
  description: string
  packOptionsText: string
  tagsText: string
  variants: ProductVariantDraft[]
  specShelfLife: string
  specStorage: string
  specCalories: string
  isPopular: boolean
  isFeatured: boolean
  isNew: boolean
  isTopSelling: boolean
  isTrending: boolean
  isDealOfTheDay: boolean
  dealEndsAtHours: string
  deletedFileIds: number[]
  bakeCurrentSlideCrop: () => Promise<ProductSlideDraft[]>
}

export type ProductSubmitResult =
  | { status: 'ok' }
  | { status: 'validation_error'; message: string }
  | { status: 'stock_toast'; message: string }

export async function validateAndSubmitProduct(
  values: ProductSubmitValues,
): Promise<ProductSubmitResult> {
  const trimmedName = values.name.trim()
  const trimmedSku = (
    values.sku.trim() ||
    `pm-${Date.now().toString(36).slice(-5)}${Math.floor(10 + Math.random() * 89)}`
  ).trim()
  const baseSlug = slugifyArmenian(trimmedName)
  const trimmedSlug = (
    values.isEdit && values.slug.trim()
      ? values.slug.trim()
      : `${baseSlug}-${trimmedSku.replace(/^pm-/, '')}`
  ).trim()

  if (stockFieldError(values.stock)) {
    return { status: 'stock_toast', message: STOCK_INTEGER_MESSAGE }
  }

  const numericBasePrice = Number(values.price)
  const numericDiscount =
    values.discountPercent.trim() !== '' ? Number(values.discountPercent) : 0

  if (!trimmedName) {
    return { status: 'validation_error', message: 'Ապրանքի անվանումը պարտադիր է' }
  }
  if (!Number.isFinite(numericBasePrice) || numericBasePrice < 0) {
    return { status: 'validation_error', message: 'Մուտքագրեք վավեր գին' }
  }
  if (
    values.discountPercent.trim() !== '' &&
    (!Number.isFinite(numericDiscount) || numericDiscount < 0 || numericDiscount >= 100)
  ) {
    return {
      status: 'validation_error',
      message: 'Զեղչը պետք է լինի 0-ից 99% սահմաններում',
    }
  }

  const finalOldPrice = numericDiscount > 0 ? Math.round(numericBasePrice) : null
  const finalPrice =
    numericDiscount > 0
      ? Math.round(numericBasePrice * (1 - numericDiscount / 100))
      : Math.round(numericBasePrice)

  let serializedDiscountEndsAt: string | null = null
  if (numericDiscount > 0 && values.discountEndsAt.trim()) {
    const parsedEnd = new Date(values.discountEndsAt)
    if (Number.isNaN(parsedEnd.getTime())) {
      return {
        status: 'validation_error',
        message: 'Մուտքագրեք զեղչի գործողության վավեր ժամկետ',
      }
    }
    serializedDiscountEndsAt = parsedEnd.toISOString()
  }

  if (!values.categorySlug) {
    return { status: 'validation_error', message: 'Ընտրեք կատեգորիան' }
  }
  if (values.hasSubcategories && !values.subcategorySlug) {
    return { status: 'validation_error', message: 'Ընտրեք ենթակատեգորիան' }
  }

  const trimmedPackText = values.packOptionsText.trim()
  const packOptions = trimmedPackText ? [trimmedPackText] : []
  const tags = values.tagsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const badge = values.badgeType
    ? { type: values.badgeType, label: values.badgeLabel.trim() || values.badgeType }
    : null
  const specs = {
    weight: values.unit.trim() || '1 հատ',
    origin: values.product?.specs?.origin || 'Հայաստան',
    shelfLife: values.specShelfLife.trim(),
    storage: values.specStorage.trim(),
    ...(values.specCalories.trim() ? { calories: values.specCalories.trim() } : {}),
  }
  const normalizedStock = Math.max(0, Math.trunc(Number(values.stock) || 0))
  const serializedVariants: Array<{
    id: string
    label: string
    color: string
    stock: number
    slideIndex: number
    slideIndices: number[]
    image?: string
    sku?: string
    price?: string
    oldPrice?: string
    unit?: string
    description?: string
  }> = []
  for (const v of values.variants) {
    const label = v.label.trim()
    if (!label) {
      return {
        status: 'validation_error',
        message: 'Լրացրեք բոլոր գույնի տարբերակների անվանումները',
      }
    }
    const vStock = Number(v.stock)
    if (!Number.isInteger(vStock) || vStock < 0) {
      return {
        status: 'validation_error',
        message: `«${label}» տարբերակի մնացորդը պետք է լինի 0 կամ դրական ամբողջ թիվ`,
      }
    }
    const slideIndices =
      Array.isArray(v.slideIndices) && v.slideIndices.length > 0
        ? v.slideIndices
        : [v.slideIndex]
    serializedVariants.push({
      id: v.id,
      label,
      color: v.color.toUpperCase(),
      stock: vStock,
      slideIndex: slideIndices[0] ?? 0,
      slideIndices,
      ...(v.image ? { image: v.image } : {}),
      // Blank = not set. Values are validated by the API, which names the variant and field.
      ...(v.sku?.trim() ? { sku: v.sku.trim() } : {}),
      ...(v.price?.trim() ? { price: v.price.trim() } : {}),
      ...(v.oldPrice?.trim() ? { oldPrice: v.oldPrice.trim() } : {}),
      ...(v.unit?.trim() ? { unit: v.unit.trim() } : {}),
      ...(v.description?.trim() ? { description: v.description } : {}),
    })
  }
  const effectiveStock =
    serializedVariants.length > 0
      ? serializedVariants.reduce((sum, v) => sum + v.stock, 0)
      : normalizedStock
  const normalizedDealHours = Math.max(1, parseInt(values.dealEndsAtHours, 10) || 24)
  const subcategory = values.hasSubcategories ? values.subcategorySlug : ''

  const variantPricingError = validateVariantSizePricing(
    values.variants,
    values.unit.trim() || '1 հատ',
  )
  if (variantPricingError) {
    return { status: 'validation_error', message: variantPricingError }
  }

  const finalSlides = await values.bakeCurrentSlideCrop()
  const mainSlide = finalSlides.find((s) => s.role === 'main')
  const gallerySlides = finalSlides.filter((s) => s.role === 'gallery')
  const replacedSlideIndices = new Set<number>()
  finalSlides.forEach((s, idx) => {
    if (s.newFile) replacedSlideIndices.add(idx)
  })
  const sanitizedVariants = serializedVariants.map((v) =>
    v.slideIndices.some((idx) => replacedSlideIndices.has(idx))
      ? { ...v, image: undefined }
      : v,
  )

  const mainUpload = mainSlide?.newFile ?? null
  const galleryReplacedSlides = gallerySlides.filter((s) => Boolean(s.newFile))
  const galleryUploads = galleryReplacedSlides.map((s) => s.newFile as File)
  const galleryReplaceIds = galleryReplacedSlides.map((s) => s.fileId ?? null)

  if (mainUpload || galleryUploads.length > 0) {
    const fd = new FormData()
    fd.append('sku', trimmedSku)
    fd.append('slug', trimmedSlug)
    fd.append('name', trimmedName)
    fd.append('category', values.categorySlug)
    fd.append('subcategory', subcategory)
    fd.append('price', String(finalPrice))
    fd.append('oldPrice', finalOldPrice !== null ? String(finalOldPrice) : '')
    fd.append('discountEndsAt', serializedDiscountEndsAt ?? '')
    fd.append('unit', values.unit.trim() || '1 հատ')
    fd.append('producer', values.producer.trim() || 'Plus-Minus')
    fd.append('stock', String(effectiveStock))
    fd.append('isActive', String(values.isActive))
    fd.append('image', values.imageUrl.trim())
    fd.append('description', values.description.trim())
    fd.append('badge', badge ? JSON.stringify(badge) : '')
    fd.append('specs', JSON.stringify(specs))
    fd.append('packOptions', JSON.stringify(packOptions))
    fd.append('tags', JSON.stringify(tags))
    fd.append('variants', JSON.stringify(sanitizedVariants))
    fd.append('isPopular', String(values.isPopular))
    fd.append('isFeatured', String(values.isFeatured))
    fd.append('isNew', String(values.isNew))
    fd.append('isTopSelling', String(values.isTopSelling))
    fd.append('isTrending', String(values.isTrending))
    fd.append('isDealOfTheDay', String(values.isDealOfTheDay))
    fd.append('dealEndsAtHours', String(normalizedDealHours))
    if (values.deletedFileIds.length > 0) {
      fd.append('deletedFileIds', JSON.stringify(values.deletedFileIds))
    }
    if (galleryUploads.length > 0) {
      fd.append('galleryReplaceIds', JSON.stringify(galleryReplaceIds))
    }
    if (mainUpload) fd.append('product_img', mainUpload)
    for (const gFile of galleryUploads) fd.append('product_gallery', gFile)

    if (values.product) await updateProduct(values.product.dbId, fd)
    else await createProduct(fd)
  } else {
    const payload = {
      sku: trimmedSku,
      slug: trimmedSlug,
      name: trimmedName,
      category: values.categorySlug,
      subcategory,
      price: finalPrice,
      oldPrice: finalOldPrice,
      discountEndsAt: serializedDiscountEndsAt,
      unit: values.unit.trim() || '1 հատ',
      producer: values.producer.trim() || 'Plus-Minus',
      stock: effectiveStock,
      isActive: values.isActive,
      image: values.imageUrl.trim() || null,
      badge,
      description: values.description.trim(),
      specs,
      packOptions,
      tags,
      variants: sanitizedVariants,
      ...(values.deletedFileIds.length > 0 ? { deletedFileIds: values.deletedFileIds } : {}),
      isPopular: values.isPopular,
      isFeatured: values.isFeatured,
      isNew: values.isNew,
      isTopSelling: values.isTopSelling,
      isTrending: values.isTrending,
      isDealOfTheDay: values.isDealOfTheDay,
      dealEndsAtHours: normalizedDealHours,
    }

    if (values.product) await updateProduct(values.product.dbId, payload)
    else await createProduct(payload)
  }

  return { status: 'ok' }
}
