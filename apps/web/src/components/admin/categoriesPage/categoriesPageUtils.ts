import type { BreadcrumbItem } from '~/components/admin/AdminUi'
import type { AdminCategory } from '~/services/adminApi'
import type { findSubcategoryMatch } from '~/utils/categoryTree'
import { normalizeSearchQuery } from '~/utils/searchValidation'

export type SubcategoryMatch = NonNullable<ReturnType<typeof findSubcategoryMatch>>
export type AdminSubcategoryNode = SubcategoryMatch['sub']

export const CATEGORY_PAGE_SIZE = 10

export function filterRootCategories(
  categories: AdminCategory[],
  query: string,
): AdminCategory[] {
  const q = normalizeSearchQuery(query).toLowerCase()
  if (!q) return categories
  return categories.filter(
    (cat) =>
      cat.name.toLowerCase().includes(q) ||
      cat.slug.toLowerCase().includes(q) ||
      cat.subcategories.some(
        (sub) =>
          sub.name.toLowerCase().includes(q) ||
          sub.slug.toLowerCase().includes(q) ||
          (sub.subcategories ?? []).some(
            (child) =>
              child.name.toLowerCase().includes(q) ||
              child.slug.toLowerCase().includes(q),
          ),
      ),
  )
}

export function buildCategoryBreadcrumbs(params: {
  activeCategory: AdminCategory | null
  activeSubcategory: SubcategoryMatch['sub'] | null
  activeSubMatch: SubcategoryMatch | null
  goRoot: () => void
  goCategory: (categorySlug: string) => void
  goSubcategory: (categorySlug: string, subcategorySlug: string) => void
}): BreadcrumbItem[] {
  const {
    activeCategory,
    activeSubcategory,
    activeSubMatch,
    goRoot,
    goCategory,
    goSubcategory,
  } = params

  if (!activeCategory) {
    return [{ label: 'Կատեգորիաներ' }]
  }
  if (!activeSubcategory) {
    return [
      { label: 'Կատեգորիաներ', onClick: goRoot },
      { label: activeCategory.name },
    ]
  }
  if (activeSubMatch?.parentSub) {
    const parentSub = activeSubMatch.parentSub
    return [
      { label: 'Կատեգորիաներ', onClick: goRoot },
      { label: activeCategory.name, onClick: () => goCategory(activeCategory.slug) },
      {
        label: parentSub.name,
        onClick: () => goSubcategory(activeCategory.slug, parentSub.slug),
      },
      { label: activeSubcategory.name },
    ]
  }
  return [
    { label: 'Կատեգորիաներ', onClick: goRoot },
    { label: activeCategory.name, onClick: () => goCategory(activeCategory.slug) },
    { label: activeSubcategory.name },
  ]
}
