import { ArrowUpDown, ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { CustomSelect } from '~/components/common/CustomSelect'
import { SORT_OPTIONS, TAB_LABELS, TAG_LABELS } from '~/constants/shop'
import type { SortOption } from '~/types/shop'
import { formatDram } from '~/utils/format'

interface FilterChipProps {
  label: string
  onRemove?: () => void
  className: string
}

function FilterChip({ label, onRemove, className }: FilterChipProps) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${className}`}
    >
      <span>{label}</span>
      <X className="h-3 w-3 shrink-0" />
    </button>
  )
}

interface ShopControlsProps {
  totalCount: number
  sort: SortOption
  activeQuery?: string
  activeCategoryLabel?: string
  activeSubcategoryLabel?: string
  activeTab?: string
  activeMaxPrice?: number
  activeTags?: string[]
  filtersOpen?: boolean
  activeFilterCount?: number
  onToggleFilters?: () => void
  onSortChange: (sort: SortOption) => void
  onRemoveCategory?: () => void
  onRemoveSubcategory?: () => void
  onRemoveQuery?: () => void
  onRemoveTab?: () => void
  onRemoveMaxPrice?: () => void
  onRemoveTag?: (tag: string) => void
  onResetFilters: () => void
  hasActiveFilters: boolean
}

export function ShopControls({
  totalCount,
  sort,
  activeQuery,
  activeCategoryLabel,
  activeSubcategoryLabel,
  activeTab,
  activeMaxPrice,
  activeTags = [],
  filtersOpen = false,
  activeFilterCount = 0,
  onToggleFilters,
  onSortChange,
  onRemoveCategory,
  onRemoveSubcategory,
  onRemoveQuery,
  onRemoveTab,
  onRemoveMaxPrice,
  onRemoveTag,
  onResetFilters,
  hasActiveFilters,
}: ShopControlsProps) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ECECEC] bg-[#F8FAF9] px-2.5 py-3 sm:px-5 sm:py-3.5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#253D4E] sm:text-sm">
        <span>
          Գտնվել է <strong className="text-[#0E9F5A]">{totalCount}</strong> ապրանք
        </span>

        {activeCategoryLabel && (
          <FilterChip
            label={activeCategoryLabel}
            onRemove={onRemoveCategory}
            className="bg-[#DEF9EC] text-[#0E9F5A] hover:bg-[#c8f3de]"
          />
        )}

        {activeSubcategoryLabel && (
          <FilterChip
            label={activeSubcategoryLabel}
            onRemove={onRemoveSubcategory}
            className="border border-[#C4E8D5] bg-white text-[#0E9F5A] hover:bg-[#F3FBF7]"
          />
        )}

        {activeTab && activeTab !== 'all' && (
          <FilterChip
            label={TAB_LABELS[activeTab] ?? activeTab}
            onRemove={onRemoveTab}
            className="border border-[#C4E8D5] bg-[#E8F8F0] text-[#0E9F5A] hover:bg-[#DEF9EC]"
          />
        )}

        {activeQuery && (
          <FilterChip
            label={`«${activeQuery}»`}
            onRemove={onRemoveQuery}
            className="border border-[#ECECEC] bg-white text-[#253D4E] hover:border-gray-300"
          />
        )}

        {activeMaxPrice !== undefined && (
          <FilterChip
            label={`Մինչև ${formatDram(activeMaxPrice)}`}
            onRemove={onRemoveMaxPrice}
            className="border border-[#C4E8D5] bg-white text-[#0E9F5A] hover:bg-[#F3FBF7]"
          />
        )}

        {activeTags.map((tag) => (
          <FilterChip
            key={tag}
            label={TAG_LABELS[tag] ?? tag}
            onRemove={() => onRemoveTag?.(tag)}
            className="border border-[#ECECEC] bg-white text-[#4B5862] hover:border-[#BCE3C9] hover:text-[#0E9F5A]"
          />
        ))}

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-100"
          >
            <X className="h-3.5 w-3.5 shrink-0" />
            Մաքրել ֆիլտրերը
          </button>
        )}
      </div>

      <div className="flex w-full items-center justify-between gap-2 lg:w-auto lg:justify-end">
        {onToggleFilters && (
          <button
            type="button"
            onClick={onToggleFilters}
            aria-expanded={filtersOpen}
            className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-bold transition-all min-[360px]:gap-1.5 min-[360px]:px-2.5 min-[360px]:text-xs sm:px-3.5 lg:hidden ${
              filtersOpen
                ? 'border-[#1FD37F] bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] text-white shadow-xs'
                : 'border-[#BCE3C9] bg-white text-[#253D4E] hover:border-[#1FD37F] hover:text-[#0E9F5A]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>Ֆիլտրել</span>
            {activeFilterCount > 0 && (
              <span
                className={`flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold ${
                  filtersOpen ? 'bg-white text-[#0E9F5A]' : 'bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] text-white'
                }`}
              >
                {activeFilterCount}
              </span>
            )}
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                filtersOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        )}

        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-initial">
          <ArrowUpDown className="hidden h-4 w-4 shrink-0 text-[#47525A] sm:block" />
          <CustomSelect
            value={sort}
            options={SORT_OPTIONS}
            onChange={(val) => onSortChange(val as SortOption)}
            ariaLabel={`Տեսակավորել՝ ${SORT_OPTIONS.find((o) => o.value === sort)?.label ?? ''}`}
            variant="pill"
            align="right"
          />
        </div>
      </div>
    </div>
  )
}
