import { useEffect, useId, useState } from 'react'
import { Check, SlidersHorizontal, X } from 'lucide-react'
import { ATTRIBUTE_OPTIONS, PRICE_FILTER_MAX, PRICE_FILTER_MIN } from '~/constants/shop'
import type { SortOption } from '~/types/shop'
import { formatDram } from '~/utils/format'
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
  onToggleDeals?: () => void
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
  const rangeId = useId()
  const initialMax = activeMaxPrice ?? PRICE_FILTER_MAX
  const [draftMaxPrice, setDraftMaxPrice] = useState(initialMax)
  const [draftTags, setDraftTags] = useState<string[]>(activeTags)

  useEffect(() => {
    if (!filtersOpen) return
    setDraftMaxPrice(activeMaxPrice ?? PRICE_FILTER_MAX)
    setDraftTags(activeTags)
  }, [filtersOpen, activeMaxPrice, activeTags])

  useEffect(() => {
    if (!filtersOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFiltersOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [filtersOpen])

  const percent = Math.min(
    100,
    Math.max(0, ((draftMaxPrice - PRICE_FILTER_MIN) / (PRICE_FILTER_MAX - PRICE_FILTER_MIN)) * 100),
  )
  const roundedPrice = Math.min(
    PRICE_FILTER_MAX,
    Math.max(PRICE_FILTER_MIN, Math.round(draftMaxPrice / 100) * 100),
  )

  const toggleTag = (key: string) => {
    setDraftTags((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    )
  }

  const handleApply = () => {
    const effectiveMaxPrice = roundedPrice >= PRICE_FILTER_MAX ? undefined : roundedPrice
    onApplyPriceAndTags(effectiveMaxPrice, draftTags)
    setFiltersOpen(false)
  }

  const handleResetAll = () => {
    setDraftMaxPrice(PRICE_FILTER_MAX)
    setDraftTags([])
    controlsProps.onResetFilters()
    setFiltersOpen(false)
  }

  const dealsActive = controlsProps.activeTab === 'deals'

  return (
    <>
      <ShopControls
        {...controlsProps}
        activeMaxPrice={activeMaxPrice}
        activeTags={activeTags}
        filtersOpen={filtersOpen}
        onToggleFilters={() => setFiltersOpen(true)}
      />

      <div
        aria-hidden={!filtersOpen}
        className={`fixed inset-0 z-50 transition-opacity duration-250 ${
          filtersOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          onClick={() => setFiltersOpen(false)}
          className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
        />

        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Ֆիլտրեր"
          className={`absolute inset-y-0 right-0 flex w-full max-w-[380px] flex-col bg-white shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            filtersOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#EAECEE] px-5 py-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#1A2433]" />
              <h2 className="text-base font-extrabold text-[#1A2433]">Ֆիլտրեր</h2>
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              aria-label="Փակել ֆիլտրերը"
              className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#1A2433]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="pm-thin-scroll flex-1 space-y-6 overflow-y-auto px-5 py-5">
            {controlsProps.onToggleDeals && (
              <button
                type="button"
                aria-pressed={dealsActive}
                onClick={controlsProps.onToggleDeals}
                className={`flex w-full items-center justify-between rounded-[10px] px-4 py-3 text-sm font-bold transition-colors ${
                  dealsActive
                    ? 'pm-btn-gradient text-white'
                    : 'bg-[#F5F6F8] text-[#1A2433] hover:bg-[#EAECEF]'
                }`}
              >
                <span>Զեղչեր և ակցիաներ</span>
                <span
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    dealsActive ? 'bg-white/30' : 'bg-[#D1D5DB]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                      dealsActive ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>
            )}

            <div className="space-y-3 border-b border-[#F1F3F5] pb-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#1A2433]">Գին, ֏</span>
                <span className="text-xs font-semibold tabular-nums text-[#0E9F5A]">
                  մինչև {formatDram(roundedPrice)}
                </span>
              </div>

              <div className="relative flex h-8 items-center">
                <div className="h-2 w-full rounded-full bg-[#E5E7EB]" />
                <div
                  className="pointer-events-none absolute left-0 h-2 rounded-full bg-gradient-to-r from-[#1FD37F] via-[#10B468] to-[#0B874B]"
                  style={{ width: `calc(10px + (100% - 20px) * ${percent / 100})` }}
                />
                <div
                  className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 rounded-full border-2 border-[#10B468] bg-white shadow-sm"
                  style={{ left: `calc(10px + (100% - 20px) * ${percent / 100})` }}
                />
                <input
                  id={rangeId}
                  name="maxPrice"
                  type="range"
                  min={PRICE_FILTER_MIN}
                  max={PRICE_FILTER_MAX}
                  step={100}
                  value={draftMaxPrice}
                  onChange={(e) => setDraftMaxPrice(Number(e.target.value))}
                  aria-label="Առավելագույն գին"
                  className="pm-range-overlay absolute inset-0 h-full w-full touch-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-[8px] bg-[#F5F6F8] px-3 py-2">
                  <span className="block text-[10px] font-medium text-[#6B7280]">Սկսած</span>
                  <span className="text-xs font-bold tabular-nums text-[#1A2433]">
                    {formatDram(0)}
                  </span>
                </div>
                <div className="rounded-[8px] bg-[#F5F6F8] px-3 py-2">
                  <span className="block text-[10px] font-medium text-[#6B7280]">Մինչև</span>
                  <span className="text-xs font-bold tabular-nums text-[#1A2433]">
                    {formatDram(roundedPrice)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="block text-sm font-bold text-[#1A2433]">Հատկանիշներ</span>
              <div className="space-y-1.5">
                {ATTRIBUTE_OPTIONS.map((opt) => {
                  const checked = draftTags.includes(opt.key)
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => toggleTag(opt.key)}
                      className="flex w-full items-center gap-3 rounded-[8px] px-2 py-2 text-left text-sm transition-colors hover:bg-[#F7F8FA]"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors ${
                          checked
                            ? 'border-[#10B468] bg-gradient-to-br from-[#1FD37F] to-[#10B468] text-white'
                            : 'border-[#D1D5DB] bg-white'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                      </span>
                      <span className={checked ? 'font-semibold text-[#1A2433]' : 'text-[#374151]'}>
                        {opt.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-[#EAECEE] bg-white p-4">
            <button
              type="button"
              onClick={handleResetAll}
              className="h-10 w-full rounded-[8px] bg-[#F3F4F6] px-4 text-xs font-bold text-[#1A2433] transition-colors hover:bg-[#E5E7EB]"
            >
              Մաքրել բոլորը
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="pm-btn-gradient h-10 w-full rounded-[8px] px-4 text-xs font-bold text-white"
            >
              Ցուցադրել ապրանքները
            </button>
          </div>
        </aside>
      </div>
    </>
  )
}
