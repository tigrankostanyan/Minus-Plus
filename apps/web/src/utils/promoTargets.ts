import type { Category, HeroSlide, PromoBannerItem, Subcategory } from '~/types/shop'

const ASCII_SLUG_RE = /^[a-z0-9_-]+$/i
const REPEATED_CHAR_TEST_RE = /^([a-zա-ֆ])\1{2,}$/i

export type HeroSlideSearchTarget =
  | { tab: 'deals' }
  | { category: string; subcategory?: string }

function filterPublishedSubcategories(subcategories: Subcategory[]): Subcategory[] {
  return subcategories
    .filter((sub) => sub.itemCount > 0)
    .map((sub) => ({
      ...sub,
      ...(Array.isArray(sub.subcategories)
        ? { subcategories: filterPublishedSubcategories(sub.subcategories) }
        : {}),
    }))
}

export function filterPublishedCategories(categories: Category[]): Category[] {
  return categories
    .filter((cat) => cat.itemCount > 0)
    .map((cat) => ({
      ...cat,
      subcategories: filterPublishedSubcategories(cat.subcategories ?? []),
    }))
}

export function isPlaceholderLabel(raw?: string | null): boolean {
  const trimmed = typeof raw === 'string' ? raw.trim() : ''
  if (!trimmed) return true
  if (REPEATED_CHAR_TEST_RE.test(trimmed)) return true
  if (ASCII_SLUG_RE.test(trimmed)) return true
  return false
}

export function isPublishedPromoBanner(
  banner: PromoBannerItem & { isActive?: boolean },
  categories: Category[],
  hasDeals: boolean,
): boolean {
  if (banner.isActive === false) return false
  if (isPlaceholderLabel(banner.title) && banner.title && REPEATED_CHAR_TEST_RE.test(banner.title.trim())) {
    return false
  }
  return resolvePromoBannerTarget(banner, categories, hasDeals) !== undefined
}

/** Same resolution as hero slides: top-level category, "parent/sub" or a bare subcategory slug. */
export function resolvePromoBannerTarget(
  banner: PromoBannerItem,
  categories: Category[],
  hasDeals = false,
): HeroSlideSearchTarget | undefined {
  return resolveHeroSlideTarget(
    { ...banner, subtitle: '', badge: '' } as unknown as HeroSlide,
    categories,
    hasDeals,
  )
}

export function resolvePromoAccessibleLabel(
  banner: PromoBannerItem,
  categories: Category[],
): string {
  const rawTitle = (banner.title || '').trim()
  if (rawTitle && !isPlaceholderLabel(rawTitle)) {
    return rawTitle
  }
  const slug = (banner.category || '').trim()
  if (slug === 'deals') return 'Զեղչեր և ակցիաներ'
  const matched = categories.find((c) => c.slug === slug)
  if (matched?.name?.trim()) return matched.name.trim()
  return 'Հատուկ առաջարկ'
}

function findPublishedSubcategoryInTree(
  subcategories: Subcategory[],
  targetSlug: string,
): Subcategory | undefined {
  for (const sub of subcategories) {
    if (sub.slug === targetSlug && sub.itemCount > 0) {
      return sub
    }
    if (Array.isArray(sub.subcategories) && sub.subcategories.length > 0) {
      const nested = findPublishedSubcategoryInTree(sub.subcategories, targetSlug)
      if (nested) return nested
    }
  }
  return undefined
}

export function resolveHeroSlideTarget(
  slide: HeroSlide,
  categories: Category[],
  hasDeals = false,
): HeroSlideSearchTarget | undefined {
  const raw = (slide.category || '').trim()
  if (!raw) return undefined
  if (raw === 'deals') {
    return hasDeals ? { tab: 'deals' } : undefined
  }
  if (raw.includes('/')) {
    const [parentSlug, subSlug] = raw.split('/').map((part) => part.trim())
    if (!parentSlug || !subSlug) return undefined
    const parent = categories.find((c) => c.slug === parentSlug && c.itemCount > 0)
    if (!parent) return undefined
    const sub = findPublishedSubcategoryInTree(parent.subcategories ?? [], subSlug)
    return sub ? { category: parent.slug, subcategory: sub.slug } : undefined
  }
  const matched = categories.find((c) => c.slug === raw && c.itemCount > 0)
  if (matched) return { category: matched.slug }

  for (const cat of categories) {
    if (cat.itemCount <= 0) continue
    const sub = findPublishedSubcategoryInTree(cat.subcategories ?? [], raw)
    if (sub) {
      return { category: cat.slug, subcategory: sub.slug }
    }
  }
  return undefined
}

export function isPublishedHeroSlide(
  slide: HeroSlide & { isActive?: boolean },
  categories: Category[],
  hasDeals = false,
): boolean {
  if (slide.isActive === false) return false
  if (slide.title && REPEATED_CHAR_TEST_RE.test(slide.title.trim())) {
    return false
  }
  return resolveHeroSlideTarget(slide, categories, hasDeals) !== undefined
}

export function resolveHeroSlideLabel(
  slide: HeroSlide,
  categories: Category[],
): string {
  const rawTitle = (slide.title || '').trim()
  if (rawTitle && !isPlaceholderLabel(rawTitle)) {
    return rawTitle
  }
  const slug = (slide.category || '').trim()
  if (slug === 'deals') return 'Զեղչեր և ակցիաներ'
  const matched = categories.find((c) => c.slug === slug)
  if (matched?.name?.trim()) return matched.name.trim()
  return 'Գլխավոր առաջարկ'
}
