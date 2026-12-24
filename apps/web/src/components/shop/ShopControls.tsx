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
      className={`inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1 text-xs font-semibold transition-colors ${className}`}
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
  onToggleDeals?: () => void
  onSortChange: (sort: SortOption) => void
  onRemoveCategory?: () => void
  onRemoveSubcategory?: () => void
  onRemoveQuery?: () => void
  onRemoveTab?: () => void
  onRemoveMaxPrice?: () => void
  onRemoveTag?: (tag: string) => void
  onResetFilters: () => void
  onShowAll?: () => void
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
  onToggleDeals,
  onSortChange,
  onRemoveCategory,
  onRemoveSubcategory,
  onRemoveQuery,
  onRemoveTab,
  onRemoveMaxPrice,
  onRemoveTag,
  onResetFilters,
  onShowAll,
  hasActiveFilters,
}: ShopControlsProps) {
  const hasExtraFilters = Boolean(
    activeQuery || (activeTab && activeTab !== 'all') || activeMaxPrice !== undefined || activeTags.length > 0,
  )

  const dealsActive = activeTab === 'deals'

  return (
    <div className="mb-5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-2">
          {onToggleDeals && (
            <button
              type="button"
              aria-pressed={dealsActive}
              onClick={onToggleDeals}
              className={`inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-[8px] border px-2.5 text-[11px] font-bold transition-all min-[380px]:px-3 sm:h-9 sm:gap-2 sm:px-3.5 sm:text-xs ${
                dealsActive
                  ? 'pm-btn-gradient border-transparent text-white'
                  : 'border-[#E5E7EB] bg-white text-[#1A2433] hover:border-[#D1D5DB]'
              }`}
            >
              <span>Զեղչեր</span>
              <span
                className={`h-2 w-2 rounded-full ${
                  dealsActive ? 'bg-white' : 'bg-[#E53935]'
                }`}
              />
            </button>
          )}

          <div className="min-w-0">
            <CustomSelect
              value={sort}
              options={SORT_OPTIONS}
              onChange={(val) => onSortChange(val as SortOption)}
              ariaLabel={`Տեսակավորել՝ ${SORT_OPTIONS.find((o) => o.value === sort)?.label ?? ''}`}
              variant="pill"
              align="left"
            />
          </div>

          {onToggleFilters && (
            <button
              type="button"
              onClick={onToggleFilters}
              aria-expanded={filtersOpen}
              className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-[8px] border px-2.5 text-[11px] font-semibold transition-all min-[380px]:gap-1.5 min-[380px]:px-3 sm:h-9 sm:px-3.5 sm:text-xs ${
                filtersOpen || activeFilterCount > 0
                  ? 'border-[#10B468] bg-[#ECF9F2] text-[#10B468]'
                  : 'border-[#E5E7EB] bg-white text-[#1A2433] hover:border-[#D1D5DB]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden min-[420px]:inline">Բոլոր ֆիլտրերը</span>
              <span className="min-[420px]:hidden">Ֆիլտրեր</span>
              {activeFilterCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-br from-[#1FD37F] to-[#10B468] px-1 text-[10px] font-bold text-white">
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
        </div>

        <span className="hidden shrink-0 text-xs text-[#6B7280] sm:inline sm:text-sm">
          <strong className="font-bold text-[#1E2F3B] tabular-nums">{totalCount}</strong> ապրանք
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
        <span className="text-xs text-[#6B7280] sm:hidden">
          <strong className="font-bold text-[#1E2F3B] tabular-nums">{totalCount}</strong> ապրանք
        </span>

        {activeTab && activeTab !== 'all' && activeTab !== 'deals' && (
          <FilterChip
            label={TAB_LABELS[activeTab] ?? activeTab}
            onRemove={onRemoveTab}
            className="border border-[#E5E7EB] bg-white text-[#1E2F3B] hover:border-[#D1D5DB]"
          />
        )}

        {activeQuery && (
          <FilterChip
            label={`«${activeQuery}»`}
            onRemove={onRemoveQuery}
            className="border border-[#E5E7EB] bg-white text-[#1E2F3B] hover:border-[#D1D5DB]"
          />
        )}

        {activeMaxPrice !== undefined && (
          <FilterChip
            label={`Մինչև ${formatDram(activeMaxPrice)}`}
            onRemove={onRemoveMaxPrice}
            className="border border-[#E5E7EB] bg-white text-[#1E2F3B] hover:border-[#D1D5DB]"
          />
        )}

        {activeTags.map((tag) => (
          <FilterChip
            key={tag}
            label={TAG_LABELS[tag] ?? tag}
            onRemove={() => onRemoveTag?.(tag)}
            className="border border-[#E5E7EB] bg-white text-[#374151] hover:border-[#D1D5DB]"
          />
        ))}

        {onShowAll && (activeCategoryLabel || activeSubcategoryLabel) && (
          <button
            type="button"
            onClick={onShowAll}
            className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-[#0E9F5A] underline-offset-2 hover:underline"
          >
            Ամբողջ տեսականին
          </button>
        )}

        {(hasExtraFilters || (hasActiveFilters && !activeCategoryLabel && !activeSubcategoryLabel)) && (
          <button
            type="button"
            onClick={onResetFilters}
            className="ml-1 inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] underline-offset-2 transition-colors hover:text-[#1E2F3B] hover:underline"
          >
            Մաքրել
          </button>
        )}
      </div>
    </div>
  )
}
