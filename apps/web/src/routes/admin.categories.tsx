import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  ChevronRight,
  FolderOpen,
  Layers,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { AdminSelect } from '~/components/admin/AdminFormControls'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { AdminProductsTable } from '~/components/admin/AdminProductsTable'
import {
  AdminBreadcrumbs,
  ConfirmDialog,
  StatusPill,
  type BreadcrumbItem,
} from '~/components/admin/AdminUi'
import { CategoryFormModal } from '~/components/admin/CategoryFormModal'
import { ProductFormModal } from '~/components/admin/ProductFormModal'
import { CategoryIcon } from '~/components/common/CategoryIcon'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import { findSubcategoryMatch } from '~/utils/categoryTree'
import {
  deleteCategory,
  deleteProduct,
  getAdminCategories,
  getAdminProductsPage,
  updateProductStock,
  type AdminCategory,
  type AdminProduct,
} from '~/services/adminApi'
import { SEARCH_MAX_LENGTH, normalizeSearchQuery } from '~/utils/searchValidation'

const PAGE_SIZE = 10

interface AdminCategoriesSearch {
  category?: string
  subcategory?: string
}

export const Route = createFileRoute('/admin/categories')({
  validateSearch: (search: Record<string, unknown>): AdminCategoriesSearch => ({
    category:
      typeof search.category === 'string' && search.category.trim()
        ? search.category.trim()
        : undefined,
    subcategory:
      typeof search.subcategory === 'string' && search.subcategory.trim()
        ? search.subcategory.trim()
        : undefined,
  }),
  component: AdminCategoriesPage,
})

function AdminCategoriesPage() {
  const navigate = useNavigate()
  const { category: activeCatSlug, subcategory: activeSubSlug } = Route.useSearch()
  const { showToast } = useToastActions()
  const { refreshBadges } = useAdminAuth()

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

  const [categoryFormOpen, setCategoryFormOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null)
  const [deleteCategoryTarget, setDeleteCategoryTarget] =
    useState<AdminCategory | null>(null)
  const [deletingCategory, setDeletingCategory] = useState(false)

  const [productFormOpen, setProductFormOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null)
  const [deleteProductTarget, setDeleteProductTarget] =
    useState<AdminProduct | null>(null)
  const [deletingProduct, setDeletingProduct] = useState(false)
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
          limit: PAGE_SIZE,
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

  const filteredRootCategories = useMemo(() => {
    const q = normalizeSearchQuery(rootSearchQuery).toLowerCase()
    if (!q) return categories
    return categories.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        cat.shortName.toLowerCase().includes(q) ||
        cat.slug.toLowerCase().includes(q) ||
        cat.subcategories.some(
          (sub) =>
            sub.name.toLowerCase().includes(q) ||
            sub.slug.toLowerCase().includes(q),
        ),
    )
  }, [categories, rootSearchQuery])

  const breadcrumbs: BreadcrumbItem[] = useMemo(() => {
    if (!activeCategory) {
      return [{ label: 'Կատեգորիաներ' }]
    }
    if (!activeSubcategory) {
      return [
        { label: 'Կատեգորիաներ', onClick: goRoot },
        { label: activeCategory.name },
      ]
    }
    return [
      { label: 'Կատեգորիաներ', onClick: goRoot },
      { label: activeCategory.name, onClick: () => goCategory(activeCategory.slug) },
      { label: activeSubcategory.name },
    ]
  }, [activeCategory, activeSubcategory, goRoot, goCategory])

  const handleConfirmDeleteCategory = async () => {
    if (!deleteCategoryTarget || deletingCategory) return
    setDeletingCategory(true)
    const deletedSlug = deleteCategoryTarget.slug
    try {
      await deleteCategory(deleteCategoryTarget.dbId)
      showToast(`«${deleteCategoryTarget.name}» կատեգորիան ջնջվեց`)
      setDeleteCategoryTarget(null)
      if (activeCategory?.slug === deletedSlug) {
        goRoot()
      }
      await loadCategories(false)
      void refreshBadges()
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Չհաջողվեց ջնջել կատեգորիան',
        'Սխալ',
      )
    } finally {
      setDeletingCategory(false)
    }
  }

  const handleUpdateStock = async (p: AdminProduct, nextStock: number) => {
    try {
      const updated = await updateProductStock(p.dbId, nextStock)
      setScopedProducts((prev) =>
        prev.map((item) => (item.dbId === p.dbId ? updated : item)),
      )
      showToast(`«${p.name}» մնացորդը թարմացվեց (${nextStock})`)
      void refreshBadges()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Սխալ', 'Սխալ')
      throw err
    }
  }

  const handleConfirmDeleteProduct = async () => {
    if (!deleteProductTarget || deletingProduct) return
    setDeletingProduct(true)
    try {
      await deleteProduct(deleteProductTarget.dbId)
      showToast(`«${deleteProductTarget.name}» ապրանքը ջնջվեց`)
      setDeleteProductTarget(null)
      await Promise.all([loadScopedProducts(false), loadCategories(false)])
      void refreshBadges()
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Չհաջողվեց ջնջել ապրանքը',
        'Սխալ',
      )
    } finally {
      setDeletingProduct(false)
    }
  }

  const activeCategoryProductCount = activeCategory?.itemCount ?? 0
  const activeSubcategoryProductCount = activeSubcategory?.itemCount ?? 0

  const showProductsToolbar =
    Boolean(activeCategory) && (Boolean(activeSubcategory) || !hasSubcategories)

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում են կատեգորիաները...">
      <div className="space-y-5">
      <div className="rounded-[22px] border border-[#EEF2F6] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        {/* Top Breadcrumb bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] bg-[#F8FAFC]/60 px-6 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {activeCategory && (
              <button
                type="button"
                onClick={() =>
                  activeSubcategory
                    ? goCategory(activeCategory.slug)
                    : goRoot()
                }
                className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] hover:text-[#059669]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Հետ</span>
              </button>
            )}
            <AdminBreadcrumbs items={breadcrumbs} />
          </div>
        </div>

        {/* Dynamic Header per drill-down level */}
        {!activeCategory ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 py-4">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-extrabold text-[#1E293B]">
                Կատեգորիաներ
              </h2>
              <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-bold text-[#475569]">
                {filteredRootCategories.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  id="admin-categories-search"
                  name="q"
                  type="text"
                  maxLength={SEARCH_MAX_LENGTH}
                  aria-label="Փնտրել կատեգորիա"
                  aria-invalid={Boolean(rootSearchValidation.error)}
                  value={rootSearchQuery}
                  onBlur={() =>
                    rootSearchValidation.sanitizeBlur(rootSearchQuery, setRootSearchQuery)
                  }
                  onChange={(e) =>
                    rootSearchValidation.sanitizeChange(e.target.value, setRootSearchQuery)
                  }
                  placeholder="Փնտրել կատեգորիա..."
                  className={`w-44 rounded-xl border bg-[#F8FAFC] py-2 pr-3 pl-8 text-xs text-[#1E293B] outline-none transition-colors focus:bg-white sm:w-56 ${
                    rootSearchValidation.error
                      ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                      : 'border-[#E2E8F0] focus:border-[#10B981]'
                  }`}
                />
                <SearchValidationAlert
                  message={rootSearchValidation.error}
                  className="w-max max-w-xs"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingCategory(null)
                  setCategoryFormOpen(true)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#10C971] to-[#059E56] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)] transition-all hover:brightness-105"
              >
                <Plus className="h-4 w-4" />
                <span>Ավելացնել</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F1F5F9] px-6 py-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${activeCategory.bgClass || 'bg-emerald-50'}`}
              >
                <CategoryIcon
                  iconName={activeCategory.iconName}
                  color={activeCategory.accentColor}
                  className="h-5 w-5"
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold text-[#1E293B]">
                    {activeSubcategory ? activeSubcategory.name : activeCategory.name}
                  </h2>
                  <StatusPill tone={activeCategory.isActive ? 'emerald' : 'amber'}>
                    {activeCategory.isActive ? 'Ակտիվ' : 'Անջատված'}
                  </StatusPill>
                </div>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {activeSubcategory
                    ? `${activeCategory.name} › ${activeSubcategoryProductCount} ապրանք`
                    : `${activeCategory.subcategories.length} ենթակատեգորիա, ${activeCategoryProductCount} ապրանք`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!activeSubcategory && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCategory(activeCategory)
                    setCategoryFormOpen(true)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Խմբագրել կատեգորիան</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null)
                  setProductFormOpen(true)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#10C971] to-[#059E56] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)] transition-all hover:brightness-105"
              >
                <Plus className="h-4 w-4" />
                <span>Ավելացնել ապրանք</span>
              </button>
            </div>
          </div>
        )}

        {/* Toolbar for leaf product table views */}
        {showProductsToolbar && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#EFEFF2] bg-[#FAFAFB] px-6 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  id="admin-category-products-search"
                  name="q"
                  type="text"
                  maxLength={SEARCH_MAX_LENGTH}
                  aria-label="Փնտրել այս բաժնում"
                  aria-invalid={Boolean(productSearchValidation.error)}
                  value={productSearchQuery}
                  onBlur={() =>
                    productSearchValidation.sanitizeBlur(
                      productSearchQuery,
                      setProductSearchQuery,
                    )
                  }
                  onChange={(e) => {
                    productSearchValidation.sanitizeChange(e.target.value, (val) => {
                      setProductSearchQuery(val)
                      setProductPage(1)
                    })
                  }}
                  placeholder="Փնտրել այս բաժնում..."
                  className={`w-48 rounded-xl border bg-white py-1.5 pr-3 pl-8 text-xs text-[#1E293B] outline-none sm:w-60 ${
                    productSearchValidation.error
                      ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                      : 'border-[#E2E8F0] focus:border-[#10B981]'
                  }`}
                />
                <SearchValidationAlert
                  message={productSearchValidation.error}
                  className="w-max max-w-xs"
                />
              </div>

              <div className="min-w-[180px]">
                <AdminSelect
                  size="sm"
                  value={productStatusFilter}
                  ariaLabel="Ֆիլտրել ըստ կարգավիճակի"
                  onChange={(val) => {
                    setProductStatusFilter(val)
                    setProductPage(1)
                  }}
                  options={[
                    { value: 'all', label: 'Բոլոր կարգավիճակները' },
                    { value: 'active', label: 'Ակտիվ' },
                    { value: 'draft', label: 'Սևագիր' },
                    { value: 'low-stock', label: 'Քիչ մնացորդ (≤5)' },
                    { value: 'out-of-stock', label: 'Սպառված (0)' },
                  ]}
                />
              </div>
            </div>

            <span className="text-xs font-semibold text-[#64748B]">
              Ցուցադրված է {scopedTotal} ապրանք
            </span>
          </div>
        )}

        {/* Main Content Body */}
        {loading ? (
          <div className="flex min-h-[280px] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#10B981]" />
          </div>
        ) : !activeCategory ? (
          /* LEVEL 1: Root Category Cards Grid */
          filteredRootCategories.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-semibold text-[#4B5563]">
                Կատեգորիաներ չեն գտնվել
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Փոխեք որոնման հարցումը կամ ավելացրեք նոր կատեգորիա
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 xl:grid-cols-3">
              {filteredRootCategories.map((cat) => {
                const subCount = cat.subcategories.length
                const prodCount = cat.itemCount

                return (
                  <div
                    key={cat.dbId}
                    role="button"
                    tabIndex={0}
                    onClick={() => goCategory(cat.slug)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        goCategory(cat.slug)
                      }
                    }}
                    className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#EEF2F6] bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-[#BCE3C9] hover:shadow-[0_12px_28px_-10px_rgba(16,185,129,0.2)] focus:border-[#10B981] focus:outline-none"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${cat.bgClass || 'bg-emerald-50'}`}
                        >
                          <CategoryIcon
                            iconName={cat.iconName}
                            color={cat.accentColor}
                            className="h-6 w-6"
                          />
                        </div>
                        <StatusPill tone={cat.isActive ? 'emerald' : 'amber'}>
                          {cat.isActive ? 'Ակտիվ' : 'Անջատված'}
                        </StatusPill>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate text-sm font-extrabold text-[#0F172A] transition-colors group-hover:text-[#059669]">
                            {cat.name}
                          </h3>
                          <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#059669]" />
                        </div>
                        <p className="mt-0.5 text-[11px] font-medium text-[#64748B]">
                          /{cat.slug}
                        </p>
                      </div>

                      {/* Counts badge */}
                      <div className="mt-3 inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-semibold text-[#334155]">
                        <Layers className="h-3.5 w-3.5 text-[#10B981]" />
                        <span>
                          {subCount} ենթակատեգորիա, {prodCount} ապրանք
                        </span>
                      </div>

                      {/* Subcategory preview pills */}
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {subCount === 0 ? (
                          <span className="text-[11px] text-[#94A3B8]">
                            Առանց ենթակատեգորիայի · սեղմեք ապրանքները տեսնելու համար
                          </span>
                        ) : (
                          <>
                            {cat.subcategories.slice(0, 3).map((sub) => (
                              <span
                                key={sub.slug}
                                className="rounded-lg bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569]"
                              >
                                {sub.name}
                              </span>
                            ))}
                            {subCount > 3 && (
                              <span className="rounded-lg bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#059669]">
                                +{subCount - 3}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setEditingCategory(cat)
                          setCategoryFormOpen(true)
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#249360] hover:underline"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Խմբագրել</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setDeleteCategoryTarget(cat)
                        }}
                        className="rounded-lg p-1.5 text-[#9CA3AF] transition-colors hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Ջնջել ${cat.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )
        ) : hasSubcategories && !activeSubcategory ? (
          /* LEVEL 2A: Category has Subcategories -> Show Subcategory Cards Grid */
          <div className="space-y-6 p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {activeCategory.subcategories.map((sub) => {
                const subProdCount = sub.itemCount

                return (
                  <button
                    key={sub.slug}
                    type="button"
                    onClick={() => goSubcategory(activeCategory.slug, sub.slug)}
                    className="group flex items-center justify-between gap-4 rounded-2xl border border-[#EEF2F6] bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#BCE3C9] hover:shadow-[0_10px_24px_-10px_rgba(16,185,129,0.2)]"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${activeCategory.bgClass || 'bg-emerald-50'}`}
                      >
                        <FolderOpen
                          className="h-5 w-5"
                          style={{ color: activeCategory.accentColor || '#10B981' }}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#0F172A] transition-colors group-hover:text-[#059669]">
                          {sub.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          /{sub.slug}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-bold text-[#334155]">
                        <Package className="h-3 w-3 text-[#10B981]" />
                        {subProdCount} ապրանք
                      </span>
                      <ChevronRight className="h-4 w-4 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#059669]" />
                    </div>
                  </button>
                )
              })}
            </div>

            {scopedTotal > 0 && (
              <div className="overflow-hidden rounded-2xl border border-[#EEF2F6]">
                <div className="border-b border-[#F1F5F9] bg-[#F8FAFC] px-5 py-3">
                  <h3 className="text-xs font-bold text-[#334155]">
                    Անմիջականորեն կատեգորիային պատկանող ապրանքներ ({scopedTotal})
                  </h3>
                </div>
                <AdminProductsTable
                  products={scopedProducts}
                  categories={categories}
                  loading={productsLoading}
                  page={productPage}
                  pageSize={PAGE_SIZE}
                  serverPaginated
                  totalItems={scopedTotal}
                  onPageChange={setProductPage}
                  onEdit={(p) => {
                    setEditingProduct(p)
                    setProductFormOpen(true)
                  }}
                  onDelete={(p) => setDeleteProductTarget(p)}
                  onUpdateStock={handleUpdateStock}
                />
              </div>
            )}
          </div>
        ) : (
          /* LEVEL 2B (no subcategories) OR LEVEL 3 (subcategory selected): Show child subcategories if any + Products Table */
          <div className="space-y-6">
            {activeCategory && activeSubChildren.length > 0 && (
              <div className="grid grid-cols-1 gap-3 px-6 pt-6 sm:grid-cols-2 xl:grid-cols-3">
                {activeSubChildren.map((child) => (
                  <button
                    key={child.slug}
                    type="button"
                    onClick={() => goSubcategory(activeCategory.slug, child.slug)}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-[#EEF2F6] bg-white p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#BCE3C9] hover:shadow-[0_10px_24px_-10px_rgba(16,185,129,0.2)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0F172A] group-hover:text-[#059669]">
                        {child.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">
                        /{child.slug}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-bold text-[#334155]">
                        <Package className="h-3 w-3 text-[#10B981]" />
                        {child.itemCount}
                      </span>
                      <ChevronRight className="h-4 w-4 text-[#94A3B8] group-hover:text-[#059669]" />
                    </div>
                  </button>
                ))}
              </div>
            )}
            <AdminProductsTable
            products={scopedProducts}
            categories={categories}
            loading={productsLoading}
            page={productPage}
            pageSize={PAGE_SIZE}
            serverPaginated
            totalItems={scopedTotal}
            onPageChange={setProductPage}
            onEdit={(p) => {
              setEditingProduct(p)
              setProductFormOpen(true)
            }}
            onDelete={(p) => setDeleteProductTarget(p)}
            onUpdateStock={handleUpdateStock}
            emptyTitle="Այս բաժնում ապրանքներ դեռ չկան"
            emptyDescription="Կարող եք ավելացնել նոր ապրանք անմիջապես այստեղից"
            onEmptyReset={
              productSearchQuery || productStatusFilter !== 'all'
                ? () => {
                    setProductSearchQuery('')
                    setDebouncedProductSearch('')
                    setProductStatusFilter('all')
                    setProductPage(1)
                  }
                : undefined
            }
            emptyResetLabel="Մաքրել ֆիլտրերը"
          />
          </div>
        )}
      </div>

      <CategoryFormModal
        open={categoryFormOpen}
        onClose={() => setCategoryFormOpen(false)}
        category={editingCategory}
        onSaved={(saved) => {
          if (
            editingCategory &&
            activeCategory?.dbId === editingCategory.dbId &&
            saved.slug !== activeCategory.slug
          ) {
            goCategory(saved.slug)
          }
          void loadCategories(false)
        }}
      />

      <ProductFormModal
        open={productFormOpen}
        onClose={() => setProductFormOpen(false)}
        product={editingProduct}
        categories={categories}
        defaultCategorySlug={activeCategory?.slug}
        defaultSubcategorySlug={activeSubcategory?.slug}
        onSaved={() => {
          void Promise.all([loadScopedProducts(false), loadCategories(false)])
          void refreshBadges()
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteCategoryTarget)}
        onClose={() => setDeleteCategoryTarget(null)}
        onConfirm={() => void handleConfirmDeleteCategory()}
        title="Ջնջել կատեգորիան"
        description={`Վստա՞հ եք, որ ցանկանում եք ջնջել «${deleteCategoryTarget?.name ?? ''}» կատեգորիան։ Եթե այնտեղ կան ապրանքներ, նախ պետք է տեղափոխել կամ ջնջել դրանք։`}
        loading={deletingCategory}
      />

      <ConfirmDialog
        open={Boolean(deleteProductTarget)}
        onClose={() => setDeleteProductTarget(null)}
        onConfirm={() => void handleConfirmDeleteProduct()}
        title="Ջնջել ապրանքը"
        description={`Վստա՞հ եք, որ ցանկանում եք ջնջել «${deleteProductTarget?.name ?? ''}» ապրանքը։ Այս գործողությունը չի կարող հետ շրջվել։`}
        loading={deletingProduct}
      />
      </div>
    </AdminPageReveal>
  )
}
