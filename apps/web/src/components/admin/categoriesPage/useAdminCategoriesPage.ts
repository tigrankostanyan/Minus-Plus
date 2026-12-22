import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useToastActions } from '~/context/ToastContext'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import {
  getAdminCategories,
  getAdminProductsPage,
  type AdminCategory,
  type AdminProduct,
} from '~/services/adminApi'
import { findSubcategoryMatch } from '~/utils/categoryTree'
import { normalizeSearchQuery } from '~/utils/searchValidation'
import {
  CATEGORY_PAGE_SIZE,
  buildCategoryBreadcrumbs,
  filterRootCategories,
} from './categoriesPageUtils'
import { useAdminCategoriesMutations } from './useAdminCategoriesMutations'

export function useAdminCategoriesPage(params: {
  activeCatSlug?: string
  activeSubSlug?: string
}) {
  const { activeCatSlug, activeSubSlug } = params
  const navigate = useNavigate()
  const { showToast } = useToastActions()

  const [categories, setCategories] = useState<AdminCategory[]>([])
  const [scopedProducts, setScopedProducts] = useState<AdminProduct[]>([])
  const [scopedTotal, setScopedTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [productsLoading, setProductsLoading] = useState(false)

  const [rootSearchQuery, setRootSearchQuery] = useState('')
  const [productSearchQuery, setProductSearchQuery] = useState('')
  const [debouncedProductSearch, setDebouncedProductSearch] = useState('')
  const [productStatusFilter, setProductStatusFilter] = useState('all')
  const [productPage, setProductPage] = useState(1)

  const productsAbortRef = useRef<AbortController | null>(null)
  const rootSearchValidation = useSearchValidation({ mode: 'default' })
  const productSearchValidation = useSearchValidation({ mode: 'default' })
  const { clearError: clearProductSearchError } = productSearchValidation

  const loadCategories = useCallback(
    async (withSpinner = true) => {
      if (withSpinner) setLoading(true)
      try {
        const cats = await getAdminCategories()
        setCategories(cats)
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Չհաջողվեց բեռնել կատեգորիաները',
          'Սխալ',
        )
      } finally {
        if (withSpinner) setLoading(false)
      }
    },
    [showToast],
  )

  useEffect(() => {
    void loadCategories(true)
  }, [loadCategories])

  // Reset local product filters when drilling into a different level
  useEffect(() => {
    setProductSearchQuery('')
    setDebouncedProductSearch('')
    clearProductSearchError()
    setProductStatusFilter('all')
    setProductPage(1)
  }, [activeCatSlug, activeSubSlug, clearProductSearchError])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedProductSearch(productSearchQuery)
    }, 240)
    return () => window.clearTimeout(timer)
  }, [productSearchQuery])

  const activeCategory = useMemo(
    () =>
      activeCatSlug
        ? categories.find((c) => c.slug === activeCatSlug) ?? null
        : null,
    [categories, activeCatSlug],
  )

  const activeSubMatch = useMemo(
    () =>
      activeCategory && activeSubSlug
        ? findSubcategoryMatch(activeCategory.subcategories, activeSubSlug)
        : null,
    [activeCategory, activeSubSlug],
  )
  const activeSubcategory = activeSubMatch?.sub ?? null
  const activeSubChildren = activeSubcategory?.subcategories ?? []
  const hasSubcategories = Boolean(
    activeCategory && activeCategory.subcategories.length > 0,
  )

  const loadScopedProducts = useCallback(
    async (withSpinner = true) => {
      if (!activeCategory) {
        setScopedProducts([])
        setScopedTotal(0)
        return
      }
      productsAbortRef.current?.abort()
      const controller = new AbortController()
      productsAbortRef.current = controller
      if (withSpinner) setProductsLoading(true)
      try {
        const res = await getAdminProductsPage({
          category: activeCategory.slug,
          subcategory: activeSubcategory
            ? activeSubcategory.slug
            : hasSubcategories
              ? 'none'
              : undefined,
          q: normalizeSearchQuery(debouncedProductSearch),
          status: productStatusFilter,
          page: productPage,
          limit: CATEGORY_PAGE_SIZE,
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        setScopedProducts(res.products)
        setScopedTotal(res.total)
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return
        showToast(
          err instanceof Error ? err.message : 'Չհաջողվեց բեռնել ապրանքները',
          'Սխալ',
        )
      } finally {
        if (!controller.signal.aborted) {
          setProductsLoading(false)
        }
      }
    },
    [
      activeCategory,
      activeSubcategory,
      hasSubcategories,
      debouncedProductSearch,
      productStatusFilter,
      productPage,
      showToast,
    ],
  )

  useEffect(() => {
    void loadScopedProducts(true)
    return () => productsAbortRef.current?.abort()
  }, [loadScopedProducts])

  const goRoot = useCallback(() => {
    void navigate({ to: '/admin/categories', search: {} })
  }, [navigate])

  const goCategory = useCallback(
    (categorySlug: string) => {
      void navigate({
        to: '/admin/categories',
        search: { category: categorySlug },
      })
    },
    [navigate],
  )

  const goSubcategory = useCallback(
    (categorySlug: string, subcategorySlug: string) => {
      void navigate({
        to: '/admin/categories',
        search: { category: categorySlug, subcategory: subcategorySlug },
      })
    },
    [navigate],
  )

  const filteredRootCategories = useMemo(
    () => filterRootCategories(categories, rootSearchQuery),
    [categories, rootSearchQuery],
  )

  const breadcrumbs = useMemo(
    () =>
      buildCategoryBreadcrumbs({
        activeCategory,
        activeSubcategory,
        activeSubMatch,
        goRoot,
        goCategory,
        goSubcategory,
      }),
    [activeCategory, activeSubcategory, activeSubMatch, goRoot, goCategory, goSubcategory],
  )

  const mutations = useAdminCategoriesMutations({
    activeCategorySlug: activeCategory?.slug,
    setCategories,
    setScopedProducts,
    loadCategories,
    loadScopedProducts,
    goRoot,
  })

  const resetProductFilters = () => {
    setProductSearchQuery('')
    setDebouncedProductSearch('')
    setProductStatusFilter('all')
    setProductPage(1)
  }

  return {
    categories,
    scopedProducts,
    scopedTotal,
    loading,
    productsLoading,
    rootSearchQuery,
    setRootSearchQuery,
    productSearchQuery,
    setProductSearchQuery,
    productStatusFilter,
    setProductStatusFilter,
    productPage,
    setProductPage,
    rootSearchValidation,
    productSearchValidation,
    activeCategory,
    activeSubMatch,
    activeSubcategory,
    activeSubChildren,
    hasSubcategories,
    filteredRootCategories,
    breadcrumbs,
    loadCategories,
    loadScopedProducts,
    goRoot,
    goCategory,
    goSubcategory,
    resetProductFilters,
    ...mutations,
  }
}
