import type { AdminCategory, AdminProduct } from '../services/adminApi'
import type { Subcategory } from '../types/shop'

export interface CategoryTreeNode {
  dbId: number
  parentId: number | null
  slug: string
  name: string
  shortName: string
  itemCount: number
  isActive: boolean
  children: CategoryTreeNode[]
}

function mapSubcategoryNode(
  sub: Subcategory,
  fallbackParentId: number,
  idx: number,
): CategoryTreeNode {
  const nodeId = sub.dbId ?? -(idx + 1)
  return {
    dbId: nodeId,
    parentId: sub.parentId ?? fallbackParentId,
    slug: sub.slug,
    name: sub.name,
    shortName: sub.name,
    itemCount: sub.itemCount,
    isActive: true,
    children: (sub.subcategories ?? []).map((child, cIdx) =>
      mapSubcategoryNode(child, nodeId, cIdx),
    ),
  }
}

export function buildCategoryTree(categories: AdminCategory[]): CategoryTreeNode[] {
  return categories.map((cat) => ({
    dbId: cat.dbId,
    parentId: cat.parentId ?? null,
    slug: cat.slug,
    name: cat.name,
    shortName: cat.shortName,
    itemCount: cat.itemCount,
    isActive: cat.isActive,
    children: (cat.subcategories ?? []).map((sub, idx) => ({
      ...mapSubcategoryNode(sub, cat.dbId, idx),
      isActive: cat.isActive,
    })),
  }))
}

export function flattenSubcategories(
  subcategories: Subcategory[] = [],
): Array<Subcategory & { parentSubcategory?: Subcategory }> {
  const out: Array<Subcategory & { parentSubcategory?: Subcategory }> = []
  for (const sub of subcategories) {
    out.push(sub)
    for (const child of sub.subcategories ?? []) {
      out.push({ ...child, parentSubcategory: sub })
    }
  }
  return out
}

export function findSubcategoryMatch(
  subcategories: Subcategory[] = [],
  subSlug?: string,
): { sub: Subcategory; parentSub?: Subcategory } | null {
  if (!subSlug) return null
  for (const sub of subcategories) {
    if (sub.slug === subSlug) return { sub }
    for (const child of sub.subcategories ?? []) {
      if (child.slug === subSlug) return { sub: child, parentSub: sub }
    }
  }
  return null
}

export function getSubcategoriesForCategory(
  categories: AdminCategory[],
  mainCategorySlug: string,
): Subcategory[] {
  if (!mainCategorySlug || mainCategorySlug === 'all') return []
  const cat = categories.find((c) => c.slug === mainCategorySlug)
  return cat?.subcategories ?? []
}

export function getCategoryPathParts(
  product: Pick<
    AdminProduct,
    'category' | 'categoryLabel' | 'subcategory' | 'subcategoryLabel'
  >,
  categories?: AdminCategory[],
): { mainLabel: string; subLabel: string | null } {
  const matchedCat = categories?.find((c) => c.slug === product.category)
  const mainLabel =
    product.categoryLabel?.trim() || matchedCat?.name || product.category || '—'

  if (!product.subcategory && !product.subcategoryLabel) {
    return { mainLabel, subLabel: null }
  }

  const match = findSubcategoryMatch(matchedCat?.subcategories, product.subcategory)
  const leafLabel =
    product.subcategoryLabel?.trim() ||
    match?.sub.name ||
    product.subcategory?.trim() ||
    null
  const subLabel =
    match?.parentSub && leafLabel
      ? `${match.parentSub.name} › ${leafLabel}`
      : leafLabel

  return { mainLabel, subLabel }
}

export function getCategoryPath(
  product: Pick<
    AdminProduct,
    'category' | 'categoryLabel' | 'subcategory' | 'subcategoryLabel'
  >,
  categories?: AdminCategory[],
): string {
  const { mainLabel, subLabel } = getCategoryPathParts(product, categories)
  return subLabel ? `${mainLabel} › ${subLabel}` : mainLabel
}

export function matchesProductStatus(
  product: AdminProduct,
  statusFilter: string,
): boolean {
  if (!statusFilter || statusFilter === 'all') return true
  if (statusFilter === 'active') return Boolean(product.isActive) && product.stock > 0
  if (statusFilter === 'draft') return !product.isActive
  if (statusFilter === 'low-stock') {
    return Boolean(product.isActive) && product.stock > 0 && product.stock <= 5
  }
  if (statusFilter === 'out-of-stock') {
    return Boolean(product.isActive) && product.stock <= 0
  }
  return true
}

export function filterAdminProducts(
  products: AdminProduct[],
  filters: {
    query?: string
    mainCategory?: string
    subcategory?: string
    status?: string
  },
): AdminProduct[] {
  const normalizedQuery = (filters.query ?? '').trim().toLowerCase()
  const mainCategory = filters.mainCategory && filters.mainCategory !== 'all'
    ? filters.mainCategory
    : ''
  const subcategory =
    mainCategory && filters.subcategory && filters.subcategory !== 'all'
      ? filters.subcategory
      : ''
  const status = filters.status ?? 'all'

  return products.filter((p) => {
    if (mainCategory && p.category !== mainCategory) return false
    if (subcategory && p.subcategory !== subcategory) return false
    if (!matchesProductStatus(p, status)) return false

    if (normalizedQuery) {
      const haystacks = [
        p.name,
        p.producer,
        p.id,
        p.categoryLabel,
        p.subcategoryLabel,
        ...(p.tags ?? []),
      ]
      const matched = haystacks.some(
        (h) => h && String(h).toLowerCase().includes(normalizedQuery),
      )
      if (!matched) return false
    }

    return true
  })
}

export function computeCategoryProductCounts(
  categories: AdminCategory[],
  products: AdminProduct[],
): {
  byCategorySlug: Map<string, number>
  bySubcategoryKey: Map<string, number>
  directByCategorySlug: Map<string, number>
} {
  const byCategorySlug = new Map<string, number>()
  const bySubcategoryKey = new Map<string, number>()
  const directByCategorySlug = new Map<string, number>()

  for (const cat of categories) {
    byCategorySlug.set(cat.slug, 0)
    directByCategorySlug.set(cat.slug, 0)
    for (const sub of cat.subcategories ?? []) {
      bySubcategoryKey.set(`${cat.slug}::${sub.slug}`, 0)
      for (const child of sub.subcategories ?? []) {
        bySubcategoryKey.set(`${cat.slug}::${child.slug}`, 0)
      }
    }
  }

  for (const p of products) {
    if (!p.category) continue
    byCategorySlug.set(p.category, (byCategorySlug.get(p.category) ?? 0) + 1)
    if (p.subcategory) {
      const key = `${p.category}::${p.subcategory}`
      bySubcategoryKey.set(key, (bySubcategoryKey.get(key) ?? 0) + 1)
    } else {
      directByCategorySlug.set(
        p.category,
        (directByCategorySlug.get(p.category) ?? 0) + 1,
      )
    }
  }

  for (const cat of categories) {
    for (const sub of cat.subcategories ?? []) {
      if (sub.subcategories && sub.subcategories.length > 0) {
        const parentKey = `${cat.slug}::${sub.slug}`
        let total = bySubcategoryKey.get(parentKey) ?? 0
        for (const child of sub.subcategories) {
          total += bySubcategoryKey.get(`${cat.slug}::${child.slug}`) ?? 0
        }
        bySubcategoryKey.set(parentKey, total)
      }
    }
  }

  return { byCategorySlug, bySubcategoryKey, directByCategorySlug }
}
