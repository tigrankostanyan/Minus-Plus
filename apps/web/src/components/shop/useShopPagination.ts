import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadShopProducts } from '~/services/productService'
import { shopStore } from '~/store/shopStore'
import type { ShopSearchParams } from '~/routes/shop'
import type { Product } from '~/types/shop'

interface UseShopPaginationParams {
  search: ShopSearchParams
  activeTags: string[]
  products: Product[]
  page: number
  limit: number
  totalPages: number
  error?: boolean
}

export function useShopPagination({
  search,
  activeTags,
  products,
  page,
  limit,
  totalPages,
  error,
}: UseShopPaginationParams) {
  const filterKey = useMemo(
    () =>
      JSON.stringify({
        category: search.category ?? '',
        subcategory: search.subcategory ?? '',
        q: search.q ?? '',
        maxPrice: search.maxPrice ?? null,
        tags: search.tags ?? '',
        tab: search.tab ?? '',
        sort: search.sort ?? '',
        page,
      }),
    [
      search.category,
      search.subcategory,
      search.q,
      search.maxPrice,
      search.tags,
      search.tab,
      search.sort,
      page,
    ],
  )

  const [prevFilterKey, setPrevFilterKey] = useState(filterKey)
  const [extraProducts, setExtraProducts] = useState<Product[]>([])
  const [loadedPage, setLoadedPage] = useState(page)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(false)
  const isLoadingMoreRef = useRef(false)
  const loadAbortRef = useRef<AbortController | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  // Reset accumulated pages synchronously when route filters or initial page change
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey)
    setExtraProducts([])
    setLoadedPage(page)
    setIsLoadingMore(false)
    setLoadMoreError(false)
  }

  useEffect(() => {
    isLoadingMoreRef.current = false
    return () => {
      loadAbortRef.current?.abort()
      loadAbortRef.current = null
    }
  }, [filterKey])

  const allProducts = useMemo(() => {
    if (extraProducts.length === 0) return products
    const seen = new Set(products.map((p) => p.id))
    const merged = [...products]
    for (const p of extraProducts) {
      if (!seen.has(p.id)) {
        seen.add(p.id)
        merged.push(p)
      }
    }
    return merged
  }, [products, extraProducts])

  useEffect(() => {
    shopStore.seedProductCache(allProducts)
  }, [allProducts])

  const hasMore = !error && loadedPage < totalPages

  const loadNextPage = useCallback(async () => {
    if (isLoadingMoreRef.current || !hasMore) return
    isLoadingMoreRef.current = true
    setIsLoadingMore(true)
    setLoadMoreError(false)

    loadAbortRef.current?.abort()
    const controller = new AbortController()
    loadAbortRef.current = controller

    const nextPage = loadedPage + 1
    try {
      const res = await loadShopProducts(
        {
          category: search.category,
          subcategory: search.subcategory,
          query: search.q,
          maxPrice: search.maxPrice,
          tags: activeTags.length > 0 ? activeTags : undefined,
          tab: search.tab,
          sort: search.sort,
          page: nextPage,
          limit,
        },
        controller.signal,
      )
      if (controller.signal.aborted || res.aborted) return
      if (res.error) {
        setLoadMoreError(true)
        return
      }
      setExtraProducts((prev) => [...prev, ...res.products])
      setLoadedPage(nextPage)
    } catch {
      if (!controller.signal.aborted) {
        setLoadMoreError(true)
      }
    } finally {
      if (!controller.signal.aborted) {
        isLoadingMoreRef.current = false
        setIsLoadingMore(false)
      }
    }
  }, [
    hasMore,
    loadedPage,
    search.category,
    search.subcategory,
    search.q,
    search.maxPrice,
    activeTags,
    search.tab,
    search.sort,
    limit,
  ])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasMore || loadMoreError) return
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadNextPage()
        }
      },
      { rootMargin: '500px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loadMoreError, loadNextPage])

  return {
    allProducts,
    hasMore,
    isLoadingMore,
    loadMoreError,
    loadNextPage,
    sentinelRef,
  }
}
