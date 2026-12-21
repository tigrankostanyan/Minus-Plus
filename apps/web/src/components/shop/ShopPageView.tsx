import { useEffect, useMemo } from 'react'
import { useRouter, useRouterState } from '@tanstack/react-router'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { SidebarCategories } from '~/components/home/SidebarCategories'
import { SidebarPriceFilter } from '~/components/home/SidebarPriceFilter'
import { DesktopSubcategoryBar } from '~/components/shop/DesktopSubcategoryBar'
import { MobileCategoryStrip } from '~/components/shop/MobileCategoryStrip'
import { ShopFilterBar } from '~/components/shop/ShopFilterBar'
import { ShopHeader } from '~/components/shop/ShopHeader'
import { ShopPagination } from '~/components/shop/ShopPagination'
import { ShopProductGrid } from '~/components/shop/ShopProductGrid'
import { PRICE_FILTER_MAX, TAB_TITLES } from '~/constants/shop'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { useShopSearch } from '~/hooks/useShopSearch'
import { shopStore } from '~/store/shopStore'
import type { Product } from '~/types/shop'
import type { ShopSearchParams } from '~/routes/shop'
import { findSubcategoryMatch } from '~/utils/categoryTree'

interface ShopPageViewProps {
  search: ShopSearchParams
  products: Product[]
  total: number
  page: number
  limit: number
  totalPages: number
  error?: boolean
}

export function ShopPageView({
  search,
  products,
  total,
  page,
  limit,
  totalPages,
  error,
}: ShopPageViewProps) {
  const router = useRouter()
  const { categories } = useStoreConfig()
  const shopSearch = useShopSearch()
  const isTransitioning = useRouterState({
    select: (s) => s.isLoading && s.location.pathname === '/shop',
  })

  useEffect(() => {
    shopStore.seedProductCache(products)
  }, [products])

  const activeCategoryObj = categories.find((c) => c.slug === search.category)
  const activeSubObj = findSubcategoryMatch(
    activeCategoryObj?.subcategories,
    search.subcategory,
  )?.sub
  const activeTags = useMemo(
    () => (search.tags ? search.tags.split(',').filter(Boolean) : []),
    [search.tags],
  )
  const activeFilterCount = (search.maxPrice ? 1 : 0) + activeTags.length
  const hasActiveFilters = Boolean(
    search.category ||
      search.subcategory ||
      search.q ||
      search.maxPrice ||
      activeTags.length ||
      (search.tab && search.tab !== 'all'),
  )

  const pageHeading = activeSubObj
    ? activeSubObj.name
    : activeCategoryObj
      ? activeCategoryObj.name
      : search.tab && TAB_TITLES[search.tab]
        ? TAB_TITLES[search.tab]
        : 'Խանութի ամբողջ տեսականին'

  return (
    <div className="container-pm py-5 sm:py-8">
      <ShopHeader
        heading={pageHeading}
        activeCategory={activeCategoryObj}
        activeSubcategory={activeSubObj}
      />

      <MobileCategoryStrip
        categories={categories}
        activeCategorySlug={search.category}
        activeCategory={activeCategoryObj}
        activeSubcategorySlug={search.subcategory}
      />

      <div className="flex flex-col gap-7 lg:flex-row">
        <aside className="hidden w-full shrink-0 space-y-6 lg:block lg:w-72">
          <SidebarCategories
            categories={categories}
            activeCategory={search.category}
            activeSubcategory={search.subcategory}
          />
          <SidebarPriceFilter
            initialMaxPrice={search.maxPrice ?? PRICE_FILTER_MAX}
            initialTags={activeTags}
            onApply={shopSearch.applyPriceAndTags}
          />
        </aside>

        <div className="min-w-0 flex-1">
          {activeCategoryObj && (
            <DesktopSubcategoryBar
              activeCategory={activeCategoryObj}
              activeSubcategorySlug={search.subcategory}
            />
          )}

          <ShopFilterBar
            totalCount={total}
            sort={search.sort ?? 'popular'}
            activeQuery={search.q}
            activeCategoryLabel={activeCategoryObj?.name}
            activeSubcategoryLabel={activeSubObj?.name}
            activeTab={search.tab}
            activeMaxPrice={search.maxPrice}
            activeTags={activeTags}
            activeFilterCount={activeFilterCount}
            hasActiveFilters={hasActiveFilters}
            onSortChange={shopSearch.setSort}
            onApplyPriceAndTags={shopSearch.applyPriceAndTags}
            onRemoveCategory={shopSearch.removeCategory}
            onRemoveSubcategory={shopSearch.removeSubcategory}
            onRemoveQuery={shopSearch.removeQuery}
            onRemoveTab={shopSearch.removeTab}
            onRemoveMaxPrice={shopSearch.removeMaxPrice}
            onRemoveTag={shopSearch.removeTag}
            onResetFilters={shopSearch.resetFilters}
          />

          <div
            aria-busy={isTransitioning}
            className={`transition-opacity duration-300 ease-out ${isTransitioning ? 'opacity-50' : 'opacity-100'}`}
          >
            {error ? (
              <div className="rounded-3xl border border-rose-200 bg-white px-4 py-14 text-center sm:px-6 sm:py-16">
                <AlertCircle className="mx-auto h-12 w-12 text-rose-500" />
                <h2 className="mt-4 text-lg font-bold text-[#253D4E]">
                  Չհաջողվեց բեռնել տեսականին
                </h2>
                <p className="mt-1 text-sm text-[#47525A]">
                  Սերվերի կամ ինտերնետ կապի ժամանակավոր խափանում է տեղի ունեցել։ Փորձեք կրկին։
                </p>
                <button
                  type="button"
                  onClick={() => void router.invalidate()}
                  className="btn-primary mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-xs"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Կրկին փորձել</span>
                </button>
              </div>
            ) : (
              <ShopProductGrid
                products={products}
                onResetFilters={shopSearch.resetFilters}
              />
            )}
          </div>

          {!error && (
            <ShopPagination
              page={page}
              totalPages={totalPages}
              total={total}
              limit={limit}
              onPageChange={shopSearch.setPage}
            />
          )}
        </div>
      </div>
    </div>
  )
}
