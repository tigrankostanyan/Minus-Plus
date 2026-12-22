import { useCallback, useEffect, useRef, useState } from 'react'
import { useToastActions } from '~/context/ToastContext'
import {
  getAdminCategories,
  getAdminProductsPage,
  type AdminCategory,
  type AdminProduct,
} from '~/services/adminApi'
import { normalizeSearchQuery } from '~/utils/searchValidation'
import {
  useAdminProductsFilters,
  type AdminProductsSearch,
} from './useAdminProductsFilters'

export type { AdminProductsSearch }

const PAGE_SIZE = 20

export function useAdminProductsData(searchParams: AdminProductsSearch) {
  const { showToast } = useToastActions()

  const [products, setProducts] = useState<AdminProduct[]>([])
  const [total, setTotal] = useState(0)
  const [categories, setCategories] = useState<AdminCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)

  const nextPageRef = useRef(1)
  const loadingMoreRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)

  const filters = useAdminProductsFilters(searchParams, categories, total)

  const loadCategories = useCallback(async () => {
    try {
      const catsRes = await getAdminCategories()
      setCategories(catsRes)
    } catch {
      // Non-fatal; product query handles user-facing errors
    }
  }, [])

  useEffect(() => {
    void loadCategories()
  }, [loadCategories])

  const loadProductsPage = useCallback(
    async (withSpinner = true) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      loadingMoreRef.current = false
      setLoadingMore(false)
      nextPageRef.current = 1
      if (withSpinner) setLoading(true)
      try {
        const res = await getAdminProductsPage({
          q: normalizeSearchQuery(filters.debouncedQuery),
          category: filters.mainCategoryFilter,
          subcategory: filters.effectiveSubcategoryFilter,
          status: filters.statusFilter,
          tab: filters.sectionFilter,
          page: 1,
          limit: PAGE_SIZE,
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        setProducts(res.products)
        setTotal(res.total)
        nextPageRef.current = 2
        setHasMore(res.products.length < res.total && res.totalPages > 1)
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return
        showToast(
          err instanceof Error ? err.message : 'Չհաջողվեց բեռնել ապրանքները',
          'Սխալ',
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    },
    [
      filters.debouncedQuery,
      filters.mainCategoryFilter,
      filters.effectiveSubcategoryFilter,
      filters.statusFilter,
      filters.sectionFilter,
      showToast,
    ],
  )

  const loadMoreProducts = useCallback(async () => {
    if (loadingMoreRef.current || !hasMore) return
    loadingMoreRef.current = true
    setLoadingMore(true)
    const targetPage = nextPageRef.current
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const res = await getAdminProductsPage({
        q: normalizeSearchQuery(filters.debouncedQuery),
        category: filters.mainCategoryFilter,
        subcategory: filters.effectiveSubcategoryFilter,
        status: filters.statusFilter,
        tab: filters.sectionFilter,
        page: targetPage,
        limit: PAGE_SIZE,
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      let mergedLength = 0
      setProducts((prev) => {
        const seen = new Set(prev.map((item) => item.dbId))
        const appended = res.products.filter((item) => !seen.has(item.dbId))
        const next = [...prev, ...appended]
        mergedLength = next.length
        return next
      })
      setTotal(res.total)
      nextPageRef.current = targetPage + 1
      setHasMore(
        res.products.length > 0 &&
          targetPage < res.totalPages &&
          mergedLength < res.total,
      )
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return
      showToast(
        err instanceof Error ? err.message : 'Չհաջողվեց բեռնել հաջորդ ապրանքները',
        'Սխալ',
      )
    } finally {
      if (!controller.signal.aborted) {
        loadingMoreRef.current = false
        setLoadingMore(false)
      }
    }
  }, [
    hasMore,
    filters.debouncedQuery,
    filters.mainCategoryFilter,
    filters.effectiveSubcategoryFilter,
    filters.statusFilter,
    filters.sectionFilter,
    showToast,
  ])

  useEffect(() => {
    void loadProductsPage(true)
    return () => abortRef.current?.abort()
  }, [loadProductsPage])

  return {
    products,
    setProducts,
    total,
    setTotal,
    categories,
    loading,
    loadingMore,
    hasMore,
    loadCategories,
    loadProductsPage,
    loadMoreProducts,
    ...filters,
  }
}
