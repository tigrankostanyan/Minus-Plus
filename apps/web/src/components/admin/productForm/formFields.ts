import type { AdminCategory, AdminProduct } from '~/services/adminApi'
import type { ProductBadgeType } from '~/types/shop'
import { flattenSubcategories } from '~/utils/categoryTree'
import { toDatetimeLocalInput } from './helpers'
import type { ProductVariantDraft } from './ProductVariantsSection'

export interface ProductFormFields {
  name: string
  sku: string
  slug: string
  categorySlug: string
  subcategorySlug: string
  price: string
  costPrice: string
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
}

export function createEmptyProductFormFields(): ProductFormFields {
  return {
    name: '',
    sku: '',
    slug: '',
    categorySlug: '',
    subcategorySlug: '',
    price: '',
    costPrice: '',
    discountPercent: '',
    discountEndsAt: '',
    unit: '1 հատ',
    producer: 'Plus-Minus',
    stock: '20',
    isActive: true,
    imageUrl: '',
    badgeType: '',
    badgeLabel: '',
    description: '',
    packOptionsText: '',
    tagsText: '',
    variants: [],
    specShelfLife: '',
    specStorage: '',
    specCalories: '',
    isPopular: false,
    isFeatured: false,
    isNew: false,
    isTopSelling: false,
    isTrending: false,
    isDealOfTheDay: false,
    dealEndsAtHours: '24',
  }
}

export function buildProductFormFields(
  product: AdminProduct | null,
  categories: AdminCategory[],
  defaultCategorySlug?: string,
  defaultSubcategorySlug?: string,
): ProductFormFields {
  if (product) {
    const hasDiscount = Boolean(product.oldPrice && product.oldPrice > product.price)
    const mappedVariants = (product.variants || []).map((v, idx) => {
      const slideIndices =
        Array.isArray(v.slideIndices) && v.slideIndices.length > 0
          ? v.slideIndices
          : [typeof v.slideIndex === 'number' ? v.slideIndex : idx]
      const vHasDiscount = Boolean(v.oldPrice && v.price && v.oldPrice > v.price)
      return {
        id: v.id,
        label: v.label,
        color: v.color,
        stock: String(v.stock ?? 0),
        slideIndex: slideIndices[0] ?? idx,
        slideIndices,
        image: v.image,
        sku: v.sku || '',
        name: v.name || '',
        price: vHasDiscount ? String(v.oldPrice) : v.price ? String(v.price) : '',
        oldPrice: v.oldPrice ? String(v.oldPrice) : '',
        discountPercent:
          vHasDiscount && v.oldPrice && v.price
            ? String(Math.round(((v.oldPrice - v.price) / v.oldPrice) * 100))
            : '',
        costPrice: v.costPrice ? String(v.costPrice) : '',
        unit: v.unit || '',
        description: v.description || '',
      }
    })
    const derivedStock =
      mappedVariants.length > 0
        ? mappedVariants.reduce((sum, v) => sum + Math.max(0, Math.trunc(Number(v.stock) || 0)), 0)
        : (product.stock ?? 0)
    return {
      name: product.name,
      sku: product.id,
      slug: product.slug,
      categorySlug: product.category || categories[0]?.slug || '',
      subcategorySlug:
        product.subcategory ||
        categories.find((c) => c.slug === product.category)?.subcategories[0]?.slug ||
        '',
      price: String(hasDiscount ? product.oldPrice : product.price),
      costPrice: product.costPrice ? String(product.costPrice) : '',
      discountPercent:
        hasDiscount && product.oldPrice
          ? String(Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100))
          : '',
      discountEndsAt: hasDiscount ? toDatetimeLocalInput(product.discountEndsAt) : '',
      unit: product.unit || '1 հատ',
      producer: product.producer || 'Plus-Minus',
      stock: String(derivedStock),
      isActive: Boolean(product.isActive),
      imageUrl: product.image || '',
      badgeType: product.badge?.type || '',
      badgeLabel: product.badge?.label || '',
      description: product.description || '',
      packOptionsText: (product.packOptions || []).join(', '),
      tagsText: (product.tags || []).join(', '),
      variants: mappedVariants,
      specShelfLife: product.specs?.shelfLife || '',
      specStorage: product.specs?.storage || '',
      specCalories: product.specs?.calories || '',
      isPopular: Boolean(product.isPopular),
      isFeatured: Boolean(product.isFeatured),
      isNew: Boolean(product.isNew),
      isTopSelling: Boolean(product.isTopSelling),
      isTrending: Boolean(product.isTrending),
      isDealOfTheDay: Boolean(product.isDealOfTheDay),
      dealEndsAtHours: String(product.dealEndsAtHours ?? 24),
    }
  }

  const initialCat =
    (defaultCategorySlug
      ? categories.find((c) => c.slug === defaultCategorySlug)
      : undefined) ?? categories[0]
  const flatInitialSubs = flattenSubcategories(initialCat?.subcategories ?? [])
  const initialSub =
    (defaultSubcategorySlug
      ? flatInitialSubs.find((s) => s.slug === defaultSubcategorySlug)
      : undefined) ?? flatInitialSubs[0]

  return {
    name: '',
    sku: `pm-${Date.now().toString(36).slice(-5)}${Math.floor(10 + Math.random() * 89)}`,
    slug: '',
    categorySlug: initialCat?.slug || '',
    subcategorySlug: initialSub?.slug || '',
    price: '',
    costPrice: '',
    discountPercent: '',
    discountEndsAt: '',
    unit: '500 գ',
    producer: 'Plus-Minus',
    stock: '25',
    isActive: true,
    imageUrl: '',
    badgeType: '',
    badgeLabel: '',
    description: '',
    packOptionsText: '',
    tagsText: 'հայկական',
    variants: [],
    specShelfLife: '',
    specStorage: '',
    specCalories: '',
    isPopular: false,
    isFeatured: false,
    isNew: true,
    isTopSelling: false,
    isTrending: false,
    isDealOfTheDay: false,
    dealEndsAtHours: '24',
  }
}
