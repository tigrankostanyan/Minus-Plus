import { useMemo } from 'react'
import { Link, useRouter, useRouterState } from '@tanstack/react-router'
import { AlertCircle, ChevronRight, Loader2, RefreshCw } from 'lucide-react'
import { ShopCategoryStrip } from '~/components/shop/ShopCategoryStrip'
import { ShopFilterBar } from '~/components/shop/ShopFilterBar'
import { ShopProductGrid } from '~/components/shop/ShopProductGrid'
import { useShopPagination } from '~/components/shop/useShopPagination'
import { TAB_TITLES } from '~/constants/shop'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { useShopSearch } from '~/hooks/useShopSearch'
import type { ShopSearchParams } from '~/routes/shop'
import type { Product } from '~/types/shop'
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

  const activeTags = useMemo(
    () => (search.tags ? search.tags.split(',').filter(Boolean) : []),
    [search.tags],
  )

  const {
    allProducts,
    hasMore,
    isLoadingMore,
    loadMoreError,
    loadNextPage,
    sentinelRef,
  } = useShopPagination({
    search,
    activeTags,
    products,
    page,
    limit,
    totalPages,
    error,
  })

  const activeCategoryObj = categories.find((c) => c.slug === search.category)
  const activeSubObj = findSubcategoryMatch(
    activeCategoryObj?.subcategories,
    search.subcategory,
  )?.sub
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
    <div className="container-pm py-5 sm:py-7">
      <nav
        aria-label="Breadcrumb"
        className="mb-3.5 flex flex-wrap items-center gap-1.5 text-xs text-[#6B7280]"
      >
        <Link to="/" className="transition-colors hover:text-[#1A2433]">
          Գլխավոր
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
        <Link
          to="/shop"
          className={
            activeCategoryObj
              ? 'transition-colors hover:text-[#1A2433]'
              : 'font-medium text-[#1A2433]'
          }
        >
          Խանութ
        </Link>
        {activeCategoryObj && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
            <Link
              to="/shop"
              search={{ category: activeCategoryObj.slug }}
              className={
                activeSubObj
                  ? 'transition-colors hover:text-[#1A2433]'
                  : 'font-medium text-[#1A2433]'
              }
            >
              {activeCategoryObj.name}
            </Link>
          </>
        )}
        {activeSubObj && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
            <span className="font-medium text-[#1A2433]">{activeSubObj.name}</span>
          </>
        )}
      </nav>

      <ShopCategoryStrip
        categories={categories}
        activeCategory={activeCategoryObj}
        activeSubcategory={activeSubObj}
        activeSubcategorySlug={search.subcategory}
        heading={pageHeading}
        totalCount={total}
      />

      <div className="min-w-0">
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
          onToggleDeals={shopSearch.toggleDeals}
          onApplyPriceAndTags={shopSearch.applyPriceAndTags}
          onRemoveCategory={shopSearch.removeCategory}
          onRemoveSubcategory={shopSearch.removeSubcategory}
          onRemoveQuery={shopSearch.removeQuery}
          onRemoveTab={shopSearch.removeTab}
          onRemoveMaxPrice={shopSearch.removeMaxPrice}
          onRemoveTag={shopSearch.removeTag}
          onResetFilters={shopSearch.resetFilters}
          onShowAll={shopSearch.showAll}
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
              products={allProducts}
              onResetFilters={shopSearch.resetFilters}
            />
          )}
        </div>

        {hasMore && (
          <div
            ref={sentinelRef}
            className="mt-8 flex flex-col items-center gap-3 py-2 [overflow-anchor:none]"
          >
            {isLoadingMore ? (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#6B7280]">
                <Loader2 className="h-4 w-4 animate-spin text-[#0E9F5A]" />
                <span>Բեռնվում են հաջորդ ապրանքները…</span>
              </div>
            ) : loadMoreError ? (
              <button
                type="button"
                onClick={() => void loadNextPage()}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E5E7EB] bg-white px-5 py-2.5 text-xs font-bold text-[#1A2433] transition-colors hover:border-[#0E9F5A] hover:text-[#0E9F5A]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Կրկին փորձել</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void loadNextPage()}
                className="rounded-[8px] border border-[#E5E7EB] bg-white px-6 py-2.5 text-xs font-bold text-[#1A2433] transition-colors hover:border-[#0E9F5A] hover:text-[#0E9F5A]"
              >
                Ցուցադրել ևս ({Math.min(limit, Math.max(0, total - allProducts.length))})
              </button>
            )}
            <span className="text-[11px] font-medium tabular-nums text-[#9CA3AF]">
              Ցուցադրված է {allProducts.length} / {total} ապրանքից
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
