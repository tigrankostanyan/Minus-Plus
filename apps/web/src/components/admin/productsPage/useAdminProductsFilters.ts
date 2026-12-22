import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import type { AdminCategory } from '~/services/adminApi'
import { getSubcategoriesForCategory } from '~/utils/categoryTree'
import { normalizeSearchQuery } from '~/utils/searchValidation'

export interface AdminProductsSearch {
  q?: string
  category?: string
  subcategory?: string
  status?: string
  tab?: string
}

export function useAdminProductsFilters(
  searchParams: AdminProductsSearch,
  categories: AdminCategory[],
  total: number,
) {
  const navigate = useNavigate()

  const [searchQuery, setSearchQuery] = useState(searchParams.q ?? '')
  const [debouncedQuery, setDebouncedQuery] = useState(searchParams.q ?? '')
  const [mainCategoryFilter, setMainCategoryFilter] = useState(
    searchParams.category ?? 'all',
  )
  const [subcategoryFilter, setSubcategoryFilter] = useState(
    searchParams.category ? (searchParams.subcategory ?? 'all') : 'all',
  )
  const [statusFilter, setStatusFilter] = useState(searchParams.status ?? 'all')
  const [sectionFilter, setSectionFilter] = useState(searchParams.tab ?? 'all')

  const lastSyncedUrlQRef = useRef<string>(searchParams.q ?? '')

  const {
    error: searchError,
    clearError: clearSearchError,
    sanitizeChange: sanitizeProductSearchChange,
    sanitizeBlur: sanitizeProductSearchBlur,
  } = useSearchValidation({ mode: 'default' })

  // Sync external navigation search updates without bypassing typing debounce
  useEffect(() => {
    const nextQ = searchParams.q ?? ''
    if (nextQ !== lastSyncedUrlQRef.current) {
      lastSyncedUrlQRef.current = nextQ
      setSearchQuery(nextQ)
      setDebouncedQuery(nextQ)
    }
    setMainCategoryFilter(searchParams.category ?? 'all')
    setSubcategoryFilter(
      searchParams.category ? (searchParams.subcategory ?? 'all') : 'all',
    )
    setStatusFilter(searchParams.status ?? 'all')
    setSectionFilter(searchParams.tab ?? 'all')
  }, [
    searchParams.q,
    searchParams.category,
    searchParams.subcategory,
    searchParams.status,
    searchParams.tab,
  ])

  const syncSearchUrl = useCallback(
    (next: AdminProductsSearch) => {
      const clean: AdminProductsSearch = {}
      const cleanQ = next.q ? normalizeSearchQuery(next.q) : ''
      if (cleanQ) clean.q = cleanQ
      if (next.category && next.category !== 'all') clean.category = next.category
      if (
        next.category &&
        next.category !== 'all' &&
        next.subcategory &&
        next.subcategory !== 'all'
      ) {
        clean.subcategory = next.subcategory
      }
      if (next.status && next.status !== 'all') clean.status = next.status
      if (next.tab && next.tab !== 'all') clean.tab = next.tab

      lastSyncedUrlQRef.current = cleanQ
      void navigate({ to: '/admin/products', search: clean, replace: true })
    },
    [navigate],
  )

  const availableSubcategories = useMemo(
    () => getSubcategoriesForCategory(categories, mainCategoryFilter),
    [categories, mainCategoryFilter],
  )

  const effectiveSubcategoryFilter = useMemo(() => {
    if (mainCategoryFilter === 'all' || availableSubcategories.length === 0) {
      return 'all'
    }
    if (
      subcategoryFilter !== 'all' &&
      !availableSubcategories.some((s) => s.slug === subcategoryFilter)
    ) {
      return 'all'
    }
    return subcategoryFilter
  }, [mainCategoryFilter, availableSubcategories, subcategoryFilter])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery)
      const normalized = normalizeSearchQuery(searchQuery)
      if (normalized !== lastSyncedUrlQRef.current) {
        syncSearchUrl({
          q: searchQuery,
          category: mainCategoryFilter,
          subcategory: effectiveSubcategoryFilter,
          status: statusFilter,
          tab: sectionFilter,
        })
      }
    }, 240)
    return () => window.clearTimeout(timer)
  }, [
    searchQuery,
    mainCategoryFilter,
    effectiveSubcategoryFilter,
    statusFilter,
    sectionFilter,
    syncSearchUrl,
  ])

  const totalCatalogCount = useMemo(
    () => categories.reduce((sum, cat) => sum + (cat.itemCount || 0), 0),
    [categories],
  )

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      mainCategoryFilter !== 'all' ||
      effectiveSubcategoryFilter !== 'all' ||
      statusFilter !== 'all' ||
      sectionFilter !== 'all',
  )

  const handleMainCategoryChange = (nextCategory: string) => {
    setMainCategoryFilter(nextCategory)
    setSubcategoryFilter('all')
    syncSearchUrl({
      q: searchQuery,
      category: nextCategory,
      subcategory: 'all',
      status: statusFilter,
      tab: sectionFilter,
    })
  }

  const handleSubcategoryChange = (nextSubcategory: string) => {
    setSubcategoryFilter(nextSubcategory)
    syncSearchUrl({
      q: searchQuery,
      category: mainCategoryFilter,
      subcategory: nextSubcategory,
      status: statusFilter,
      tab: sectionFilter,
    })
  }

  const handleStatusChange = (nextStatus: string) => {
    setStatusFilter(nextStatus)
    syncSearchUrl({
      q: searchQuery,
      category: mainCategoryFilter,
      subcategory: effectiveSubcategoryFilter,
      status: nextStatus,
      tab: sectionFilter,
    })
  }

  const handleSectionChange = (nextSection: string) => {
    setSectionFilter(nextSection)
    syncSearchUrl({
      q: searchQuery,
      category: mainCategoryFilter,
      subcategory: effectiveSubcategoryFilter,
      status: statusFilter,
      tab: nextSection,
    })
  }

  const resetFilters = () => {
    setSearchQuery('')
    setDebouncedQuery('')
    clearSearchError()
    setMainCategoryFilter('all')
    setSubcategoryFilter('all')
    setStatusFilter('all')
    setSectionFilter('all')
    void navigate({ to: '/admin/products', search: {}, replace: true })
  }

  const mainCategoryObj = categories.find((c) => c.slug === mainCategoryFilter)
  const mainCategoryCount = mainCategoryObj?.itemCount ?? total
  const subcategorySelectDisabled =
    mainCategoryFilter === 'all' || availableSubcategories.length === 0

  return {
    searchQuery,
    setSearchQuery,
    debouncedQuery,
    searchError,
    sanitizeProductSearchChange,
    sanitizeProductSearchBlur,
    mainCategoryFilter,
    availableSubcategories,
    effectiveSubcategoryFilter,
    statusFilter,
    sectionFilter,
    totalCatalogCount,
    hasActiveFilters,
    mainCategoryCount,
    subcategorySelectDisabled,
    handleMainCategoryChange,
    handleSubcategoryChange,
    handleStatusChange,
    handleSectionChange,
    resetFilters,
  }
}
