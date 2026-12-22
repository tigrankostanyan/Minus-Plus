import {
  createProduct,
  deleteAdminImage,
  updateProduct,
  type AdminProduct,
} from '~/services/adminApi'
import type { ProductBadgeType } from '~/types/shop'
import { stockFieldError, STOCK_INTEGER_MESSAGE } from '~/utils/numberField'
import { slugifyArmenian, type ProductSlideDraft } from './helpers'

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

  const packOptions = values.packOptionsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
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
  const normalizedDealHours = Math.max(1, parseInt(values.dealEndsAtHours, 10) || 24)
  const subcategory = values.hasSubcategories ? values.subcategorySlug : ''

  const finalSlides = await values.bakeCurrentSlideCrop()
  const mainSlide = finalSlides.find((s) => s.role === 'main')
  const gallerySlides = finalSlides.filter((s) => s.role === 'gallery')

  const toDelete = [...values.deletedFileIds]
  for (const gs of gallerySlides) {
    if (gs.fileId && gs.newFile && !toDelete.includes(gs.fileId)) {
      toDelete.push(gs.fileId)
    }
  }
  if (toDelete.length > 0) {
    await Promise.all(toDelete.map((id) => deleteAdminImage(id)))
  }

  const mainUpload = mainSlide?.newFile ?? null
  const galleryUploads = gallerySlides
    .map((s) => s.newFile)
    .filter((f): f is File => Boolean(f))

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
    fd.append('stock', String(normalizedStock))
    fd.append('isActive', String(values.isActive))
    fd.append('image', values.imageUrl.trim())
    fd.append('description', values.description.trim())
    fd.append('badge', badge ? JSON.stringify(badge) : '')
    fd.append('specs', JSON.stringify(specs))
    fd.append('packOptions', JSON.stringify(packOptions))
    fd.append('tags', JSON.stringify(tags))
    fd.append('isPopular', String(values.isPopular))
    fd.append('isFeatured', String(values.isFeatured))
    fd.append('isNew', String(values.isNew))
    fd.append('isTopSelling', String(values.isTopSelling))
    fd.append('isTrending', String(values.isTrending))
    fd.append('isDealOfTheDay', String(values.isDealOfTheDay))
    fd.append('dealEndsAtHours', String(normalizedDealHours))
    if (mainUpload) {
      fd.append('product_img', mainUpload)
    }
    for (const gFile of galleryUploads) {
      fd.append('product_gallery', gFile)
    }

    if (values.product) {
      await updateProduct(values.product.dbId, fd)
    } else {
      await createProduct(fd)
    }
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
      stock: normalizedStock,
      isActive: values.isActive,
      image: values.imageUrl.trim() || null,
      badge,
      description: values.description.trim(),
      specs,
      packOptions,
      tags,
      isPopular: values.isPopular,
      isFeatured: values.isFeatured,
      isNew: values.isNew,
      isTopSelling: values.isTopSelling,
      isTrending: values.isTrending,
      isDealOfTheDay: values.isDealOfTheDay,
      dealEndsAtHours: normalizedDealHours,
    }

    if (values.product) {
      await updateProduct(values.product.dbId, payload)
    } else {
      await createProduct(payload)
    }
  }

  return { status: 'ok' }
}
