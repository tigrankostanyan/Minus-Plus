import { useState } from 'react'
import { SidebarPriceFilter } from '~/components/home/SidebarPriceFilter'
import { PRICE_FILTER_MAX } from '~/constants/shop'
import type { SortOption } from '~/types/shop'
import { ShopControls } from './ShopControls'

interface ShopFilterBarProps {
  totalCount: number
  sort: SortOption
  activeQuery?: string
  activeCategoryLabel?: string
  activeSubcategoryLabel?: string
  activeTab?: string
  activeMaxPrice?: number
  activeTags: string[]
  activeFilterCount: number
  hasActiveFilters: boolean
  onSortChange: (sort: SortOption) => void
  onApplyPriceAndTags: (maxPrice: number | undefined, tags: string[]) => void
  onRemoveCategory: () => void
  onRemoveSubcategory: () => void
  onRemoveQuery: () => void
  onRemoveTab: () => void
  onRemoveMaxPrice: () => void
  onRemoveTag: (tag: string) => void
  onResetFilters: () => void
}

export function ShopFilterBar({
  activeMaxPrice,
  activeTags,
  onApplyPriceAndTags,
  ...controlsProps
}: ShopFilterBarProps) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false)

  const toggleFilters = () => {
    setHasOpenedOnce(true)
    setFiltersOpen((prev) => !prev)
  }

  return (
    <>
      <ShopControls
        {...controlsProps}
        activeMaxPrice={activeMaxPrice}
        activeTags={activeTags}
        filtersOpen={filtersOpen}
        onToggleFilters={toggleFilters}
      />

      <div
        aria-hidden={!filtersOpen}
        className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden ${
          filtersOpen
            ? 'mb-5 grid-rows-[1fr] opacity-100'
            : 'pointer-events-none invisible mb-0 grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          {hasOpenedOnce && (
            <SidebarPriceFilter
              initialMaxPrice={activeMaxPrice ?? PRICE_FILTER_MAX}
              initialTags={activeTags}
              onApply={(maxPrice, tags) => {
                onApplyPriceAndTags(maxPrice, tags)
                setFiltersOpen(false)
              }}
            />
          )}
        </div>
      </div>
    </>
  )
}
