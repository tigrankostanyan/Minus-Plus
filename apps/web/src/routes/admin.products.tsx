import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ChevronRight, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import { AdminSelect } from '~/components/admin/AdminFormControls'
import { AdminProductsTable } from '~/components/admin/AdminProductsTable'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { ConfirmDialog } from '~/components/admin/AdminUi'
import { ProductFormModal } from '~/components/admin/ProductFormModal'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import {
  bulkDeleteProducts,
  deleteProduct,
  getAdminCategories,
  getAdminProductsPage,
  updateProduct,
  updateProductStock,
  type AdminCategory,
  type AdminProduct,
} from '~/services/adminApi'
import { getSubcategoriesForCategory } from '~/utils/categoryTree'
import { SEARCH_MAX_LENGTH, normalizeSearchQuery } from '~/utils/searchValidation'

const PAGE_SIZE = 20

interface AdminProductsSearch {
  q?: string
  category?: string
  subcategory?: string
  status?: string
  tab?: string
}

export const Route = createFileRoute('/admin/products')({
  validateSearch: (search: Record<string, unknown>): AdminProductsSearch => {
    return {
      q: typeof search.q === 'string' ? normalizeSearchQuery(search.q) || undefined : undefined,
      category:
        typeof search.category === 'string' && search.category.trim()
          ? search.category.trim()
          : undefined,
      subcategory:
        typeof search.subcategory === 'string' && search.subcategory.trim()
          ? search.subcategory.trim()
          : undefined,
      status:
        typeof search.status === 'string' && search.status.trim()
          ? search.status.trim()
          : undefined,
      tab:
        typeof search.tab === 'string' && search.tab.trim()
          ? search.tab.trim()
          : undefined,
    }
  },
  component: AdminProductsPage,
})

function AdminProductsPage() {
  const navigate = useNavigate()
  const searchParams = Route.useSearch()
  const { showToast } = useToastActions()
  const { refreshBadges } = useAdminAuth()

  const [products, setProducts] = useState<AdminProduct[]>([])
  const [total, setTotal] = useState(0)
  const [categories, setCategories] = useState<AdminCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)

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
  const nextPageRef = useRef(1)
  const loadingMoreRef = useRef(false)

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [formOpen, setFormOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null)
  const [deleting, setDeleting] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const lastSyncedUrlQRef = useRef<string>(searchParams.q ?? '')
  const {
    error: searchError,
    clearError: clearSearchError,
    sanitizeChange: sanitizeProductSearchChange,
    sanitizeBlur: sanitizeProductSearchBlur,
  } = useSearchValidation({ mode: 'default' })

  // Sync external navigation search updates (e.g. header quick search) without bypassing typing debounce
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
    (next: {
      q?: string
      category?: string
      subcategory?: string
      status?: string
      tab?: string
    }) => {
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
  }, [searchQuery, mainCategoryFilter, effectiveSubcategoryFilter, statusFilter, sectionFilter, syncSearchUrl])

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
          q: normalizeSearchQuery(debouncedQuery),
          category: mainCategoryFilter,
          subcategory: effectiveSubcategoryFilter,
          status: statusFilter,
          tab: sectionFilter,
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
      debouncedQuery,
      mainCategoryFilter,
      effectiveSubcategoryFilter,
      statusFilter,
      sectionFilter,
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
        q: normalizeSearchQuery(debouncedQuery),
        category: mainCategoryFilter,
        subcategory: effectiveSubcategoryFilter,
        status: statusFilter,
        tab: sectionFilter,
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
    debouncedQuery,
    mainCategoryFilter,
    effectiveSubcategoryFilter,
    statusFilter,
    sectionFilter,
    showToast,
  ])

  useEffect(() => {
    void loadProductsPage(true)
    return () => abortRef.current?.abort()
  }, [loadProductsPage])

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

  const handleSearchChange = (nextQuery: string) => {
    setSearchQuery(nextQuery)
  }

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

  const [selectAllMatching, setSelectAllMatching] = useState(false)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const toggleSelectAll = (pageIds: number[], allSelected: boolean) => {
    setSelectAllMatching(false)
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allSelected) {
        pageIds.forEach((id) => next.delete(id))
      } else {
        pageIds.forEach((id) => next.add(id))
      }
      return next
    })
  }

  const toggleSelect = (dbId: number) => {
    setSelectAllMatching(false)
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(dbId)) next.delete(dbId)
      else next.add(dbId)
      return next
    })
  }

  const [bulkUpdating, setBulkUpdating] = useState(false)

  const handleConfirmBulkDelete = async () => {
    if (bulkDeleting) return
    const ids = Array.from(selectedIds)
    if (!selectAllMatching && ids.length === 0) return
    setBulkDeleting(true)
    try {
      const result = selectAllMatching
        ? await bulkDeleteProducts({
            all: true,
            filters: {
              q: normalizeSearchQuery(searchQuery) || undefined,
              category: mainCategoryFilter !== 'all' ? mainCategoryFilter : undefined,
              subcategory:
                effectiveSubcategoryFilter !== 'all'
                  ? effectiveSubcategoryFilter
                  : undefined,
              status: statusFilter !== 'all' ? statusFilter : undefined,
              tab: sectionFilter !== 'all' ? sectionFilter : undefined,
            },
          })
        : await bulkDeleteProducts({ ids })

      setBulkDeleteOpen(false)
      setBulkDeleting(false)
      setSelectAllMatching(false)
      setSelectedIds(new Set())
      if (selectAllMatching) {
        setProducts([])
        setTotal(0)
      } else {
        const deletedSet = new Set(ids)
        setProducts((prev) => prev.filter((item) => !deletedSet.has(item.dbId)))
        setTotal((prev) => Math.max(0, prev - (result.deletedCount || ids.length)))
      }
      showToast('Հաջողությամբ ջնջվեց', 'Հաջողությամբ ջնջվեց', 'delete')
      await Promise.all([loadProductsPage(false), loadCategories()])
      void refreshBadges({ fresh: true })
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Չհաջողվեց ջնջել ապրանքները',
        'Սխալ',
      )
    } finally {
      setBulkDeleting(false)
    }
  }

  const handleBulkToggleActive = async (nextActive: boolean) => {
    if (bulkUpdating) return
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    setBulkUpdating(true)
    const succeededIds: number[] = []
    let failedCount = 0
    try {
      const BATCH_SIZE = 5
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const batch = ids.slice(i, i + BATCH_SIZE)
        const results = await Promise.allSettled(
          batch.map((id) => updateProduct(id, { isActive: nextActive }).then(() => id)),
        )
        for (const r of results) {
          if (r.status === 'fulfilled') succeededIds.push(r.value)
          else failedCount += 1
        }
      }

      if (succeededIds.length > 0) {
        setSelectedIds((prev) => {
          const next = new Set(prev)
          succeededIds.forEach((id) => next.delete(id))
          return next
        })
        await Promise.all([loadProductsPage(false), loadCategories()])
        void refreshBadges({ fresh: true })
      }

      if (failedCount === 0) {
        showToast(
          nextActive
            ? `${succeededIds.length} ապրանք ակտիվացվեց`
            : `${succeededIds.length} ապրանք դարձվեց սևագիր`,
        )
      } else if (succeededIds.length > 0) {
        showToast(
          `${succeededIds.length} ապրանք թարմացվեց, ${failedCount}-ը չհաջողվեց`,
          'Սխալ',
        )
      } else {
        showToast('Գործողությունը ձախողվեց', 'Սխալ')
      }
    } finally {
      setBulkUpdating(false)
    }
  }

  const handleUpdateStock = async (p: AdminProduct, nextStock: number) => {
    try {
      const updated = await updateProductStock(p.dbId, nextStock)
      setProducts((prev) =>
        prev.map((item) => (item.dbId === p.dbId ? updated : item)),
      )
      showToast(`«${p.name}» մնացորդը թարմացվեց (${nextStock})`)
      void refreshBadges()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Սխալ', 'Սխալ')
      throw err
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    const deletedId = deleteTarget.dbId
    try {
      await deleteProduct(deletedId)
      showToast('Հաջողությամբ ջնջվեց', 'Հաջողությամբ ջնջվեց', 'delete')
      setDeleteTarget(null)
      setDeleting(false)
      setProducts((prev) => prev.filter((item) => item.dbId !== deletedId))
      setTotal((prev) => Math.max(0, prev - 1))
      setSelectedIds((prev) => {
        if (!prev.has(deletedId)) return prev
        const next = new Set(prev)
        next.delete(deletedId)
        return next
      })
      await Promise.all([loadProductsPage(false), loadCategories()])
      void refreshBadges()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Չհաջողվեց ջնջել ապրանքը', 'Սխալ')
    } finally {
      setDeleting(false)
    }
  }

  const mainCategoryObj = categories.find((c) => c.slug === mainCategoryFilter)
  const mainCategoryCount = mainCategoryObj?.itemCount ?? total
  const subcategorySelectDisabled =
    mainCategoryFilter === 'all' || availableSubcategories.length === 0

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում են ապրանքները...">
      <div className="space-y-5">
      <div className="rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        {/* Card header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-extrabold text-[#1E293B]">Ապրանքների ցանկ</h2>
            <span className="rounded-lg bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-bold text-[#475569]">
              {total}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                id="admin-products-search"
                name="q"
                type="text"
                maxLength={SEARCH_MAX_LENGTH}
                aria-label="Փնտրել ապրանքներ"
                aria-invalid={Boolean(searchError)}
                value={searchQuery}
                onBlur={() => sanitizeProductSearchBlur(searchQuery, handleSearchChange)}
                onChange={(e) => sanitizeProductSearchChange(e.target.value, handleSearchChange)}
                placeholder="Փնտրել..."
                className={`w-44 rounded-lg border bg-[#F8FAFC] py-2 pr-3 pl-8 text-xs text-[#1E293B] outline-none transition-colors focus:bg-white sm:w-56 ${
                  searchError
                    ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                    : 'border-[#E2E8F0] focus:border-[#10B468]'
                }`}
              />
              <SearchValidationAlert message={searchError} className="w-max max-w-xs" />
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingProduct(null)
                setFormOpen(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)] transition-all hover:brightness-105"
            >
              <Plus className="h-4 w-4" />
              <span>Ավելացնել</span>
            </button>
          </div>
        </div>

        {/* Always-visible cascading filter bar */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-[#E5E7EB] bg-[#FAFAFB] px-6 py-3">
          <div className="min-w-[200px] flex-1 sm:max-w-[240px]">
            <AdminSelect
              size="sm"
              searchable
              value={mainCategoryFilter}
              ariaLabel="Գլխավոր կատեգորիա"
              onChange={handleMainCategoryChange}
              options={[
                {
                  value: 'all',
                  label: 'Բոլոր կատեգորիաները',
                  hint: String(totalCatalogCount || total),
                },
                ...categories.map((cat) => ({
                  value: cat.slug,
                  label: cat.name,
                  hint: String(cat.itemCount),
                })),
              ]}
            />
          </div>

          <ChevronRight
            aria-hidden="true"
            className="hidden h-4 w-4 shrink-0 text-[#94A3B8] sm:block"
          />

          <div className="min-w-[200px] flex-1 sm:max-w-[250px]">
            <AdminSelect
              size="sm"
              searchable={availableSubcategories.length > 5}
              disabled={subcategorySelectDisabled}
              value={subcategorySelectDisabled ? '' : effectiveSubcategoryFilter}
              placeholder={
                mainCategoryFilter === 'all'
                  ? 'Նախ ընտրեք կատեգորիա'
                  : 'Ենթակատեգորիաներ չկան'
              }
              ariaLabel="Ենթակատեգորիա"
              onChange={handleSubcategoryChange}
              options={
                subcategorySelectDisabled
                  ? []
                  : [
                      {
                        value: 'all',
                        label: 'Բոլոր ենթակատեգորիաները',
                        hint: String(mainCategoryCount),
                      },
                      ...availableSubcategories.map((sub) => ({
                        value: sub.slug,
                        label: sub.name,
                        hint: String(sub.itemCount),
                      })),
                    ]
              }
            />
          </div>

          <div className="min-w-[180px] sm:w-[195px]">
            <AdminSelect
              size="sm"
              value={statusFilter}
              ariaLabel="Ֆիլտրել ըստ կարգավիճակի"
              onChange={handleStatusChange}
              options={[
                { value: 'all', label: 'Բոլոր կարգավիճակները' },
                { value: 'active', label: 'Ակտիվ' },
                { value: 'draft', label: 'Սևագիր' },
                { value: 'low-stock', label: 'Քիչ մնացորդ (≤5)' },
                { value: 'out-of-stock', label: 'Սպառված (0)' },
              ]}
            />
          </div>

          <div className="min-w-[190px] sm:w-[215px]">
            <AdminSelect
              size="sm"
              value={sectionFilter}
              ariaLabel="Գլխավոր էջի բաժին"
              onChange={handleSectionChange}
              options={[
                { value: 'all', label: 'Գլխավոր էջի բոլոր բաժինները' },
                { value: 'popular', label: 'Պահանջված ապրանքներ' },
                { value: 'featured', label: 'Ընտրված / Առաջարկվող' },
                { value: 'topSelling', label: 'Ամենավաճառվող' },
                { value: 'deal', label: 'Օրվա առաջարկ' },
              ]}
            />
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              hasActiveFilters
                ? 'border-[#A8EDCC] bg-[#E6FCF1] text-[#0E9F5A] hover:bg-[#E6FCF1]'
                : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{hasActiveFilters ? 'Մաքրել ֆիլտրերը' : 'Տեսնել բոլորը'}</span>
          </button>
        </div>

        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#A8EDCC] bg-[#F3FDF8] px-5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#0E9F5A]">
                Ընտրված է {selectAllMatching ? total : selectedIds.size} ապրանք
              </span>
              {!selectAllMatching && total > selectedIds.size && (
                <button
                  type="button"
                  onClick={() => setSelectAllMatching(true)}
                  className="font-bold text-[#0E9F5A] underline decoration-[#10B468]/50 underline-offset-2 hover:text-[#087A43]"
                >
                  Ընտրել բոլոր {total}-ը
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={bulkUpdating || bulkDeleting}
                onClick={() => void handleBulkToggleActive(true)}
                className="rounded-lg bg-[#10B468] px-3 py-1 font-semibold text-white hover:bg-[#0E9F5A] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {bulkUpdating ? 'Թարմացվում է...' : 'Ակտիվացնել'}
              </button>
              <button
                type="button"
                disabled={bulkUpdating || bulkDeleting}
                onClick={() => void handleBulkToggleActive(false)}
                className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1 font-semibold text-[#374151] hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Դարձնել սևագիր
              </button>
              <button
                type="button"
                disabled={bulkUpdating || bulkDeleting}
                onClick={() => setBulkDeleteOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Ջնջել</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectAllMatching(false)
                  setSelectedIds(new Set())
                }}
                className="rounded-lg px-2 py-1 font-semibold text-[#6B7280] hover:text-[#1A2433]"
              >
                Մաքրել
              </button>
            </div>
          </div>
        )}

        <AdminProductsTable
          products={products}
          categories={categories}
          loading={loading}
          infiniteScroll
          hasMore={hasMore}
          loadingMore={loadingMore}
          onLoadMore={() => void loadMoreProducts()}
          totalItems={total}
          selectable
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onToggleSelectAll={toggleSelectAll}
          onEdit={(p) => {
            setEditingProduct(p)
            setFormOpen(true)
          }}
          onDelete={(p) => setDeleteTarget(p)}
          onUpdateStock={handleUpdateStock}
          onEmptyReset={hasActiveFilters ? resetFilters : undefined}
          emptyResetLabel="Մաքրել ֆիլտրերը"
        />
      </div>

      <ProductFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        product={editingProduct}
        categories={categories}
        defaultCategorySlug={
          mainCategoryFilter !== 'all' ? mainCategoryFilter : undefined
        }
        defaultSubcategorySlug={
          effectiveSubcategoryFilter !== 'all'
            ? effectiveSubcategoryFilter
            : undefined
        }
        onSaved={() => {
          void Promise.all([loadProductsPage(false), loadCategories()])
          void refreshBadges()
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Ջնջել ապրանքը"
        description={`Վստա՞հ եք, որ ցանկանում եք ջնջել «${deleteTarget?.name ?? ''}» ապրանքը։ Այս գործողությունը չի կարող հետ շրջվել։`}
        loading={deleting}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleConfirmBulkDelete()}
        title="Ջնջել ընտրված ապրանքները"
        description={`Վստա՞հ եք, որ ցանկանում եք ջնջել ${selectAllMatching ? total : selectedIds.size} ապրանք։ Այս գործողությունը չի կարող հետ շրջվել։`}
        confirmLabel={`Ջնջել (${selectAllMatching ? total : selectedIds.size})`}
        loading={bulkDeleting}
      />
      </div>
    </AdminPageReveal>
  )
}
