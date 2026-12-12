import { memo, useId, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Check, Filter } from 'lucide-react'
import { ATTRIBUTE_OPTIONS, PRICE_FILTER_MAX, PRICE_FILTER_MIN } from '~/constants/shop'
import { formatDram } from '~/utils/format'

const EMPTY_TAGS: string[] = []

interface SidebarPriceFilterProps {
  initialMaxPrice?: number
  initialTags?: string[]
  onApply?: (maxPrice: number | undefined, tags: string[]) => void
}

export const SidebarPriceFilter = memo(function SidebarPriceFilter({
  initialMaxPrice = PRICE_FILTER_MAX,
  initialTags = EMPTY_TAGS,
  onApply,
}: SidebarPriceFilterProps) {
  const navigate = useNavigate()
  const rangeId = useId()
  const initialTagsKey = initialTags.join(',')
  const propSyncKey = `${initialMaxPrice}|${initialTagsKey}`
  const [prevSyncKey, setPrevSyncKey] = useState(propSyncKey)
  const [maxPrice, setMaxPrice] = useState(initialMaxPrice)
  const [dragging, setDragging] = useState(false)
  const [selectedTags, setSelectedTags] = useState<string[]>(initialTags)

  if (propSyncKey !== prevSyncKey) {
    setPrevSyncKey(propSyncKey)
    setMaxPrice(initialMaxPrice)
    setSelectedTags(initialTagsKey ? initialTagsKey.split(',') : [])
  }

  const percent = Math.min(
    100,
    Math.max(0, ((maxPrice - PRICE_FILTER_MIN) / (PRICE_FILTER_MAX - PRICE_FILTER_MIN)) * 100),
  )
  const roundedPrice = Math.min(
    PRICE_FILTER_MAX,
    Math.max(PRICE_FILTER_MIN, Math.round(maxPrice / 100) * 100),
  )

  const toggleTag = (key: string) => {
    setSelectedTags((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    )
  }

  const handleFilter = () => {
    const effectiveMaxPrice = roundedPrice >= PRICE_FILTER_MAX ? undefined : roundedPrice
    if (onApply) {
      onApply(effectiveMaxPrice, selectedTags)
      return
    }
    navigate({
      to: '/shop',
      search: {
        maxPrice: effectiveMaxPrice,
        tags: selectedTags.length ? selectedTags.join(',') : undefined,
      },
    })
  }

  return (
    <div className="sidebar-widget">
      <h2 className="widget-title">Ֆիլտրել ըստ գնի</h2>

      <div className="space-y-3 pt-1">
        <div className="relative flex h-9 items-center">
          <div className="h-2.5 w-full rounded-full bg-[#DEF9EC]" />
          <div
            className="pointer-events-none absolute left-0 h-2.5 rounded-full bg-gradient-to-r from-[#1FD37F] to-[#10B468]"
            style={{ width: `calc(11px + (100% - 22px) * ${percent / 100})` }}
          />
          <div
            className={`pointer-events-none absolute h-5.5 w-5.5 -translate-x-1/2 rounded-full border-2 border-[#1FD37F] bg-white transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              dragging
                ? 'scale-120 shadow-lg ring-6 ring-[#1FD37F]/20'
                : 'scale-100 shadow-md ring-0 ring-[#1FD37F]/0'
            }`}
            style={{ left: `calc(11px + (100% - 22px) * ${percent / 100})` }}
          />
          <input
            id={rangeId}
            name="maxPrice"
            type="range"
            min={PRICE_FILTER_MIN}
            max={PRICE_FILTER_MAX}
            step={1}
            value={maxPrice}
            onPointerDown={() => setDragging(true)}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            onBlur={() => setDragging(false)}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            aria-label="Առավելագույն գին"
            className="pm-range-overlay absolute inset-0 h-full w-full touch-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="rounded-lg border border-[#ECECEC] bg-[#F8FAF9] px-2.5 py-1 text-[#47525A]">
            Սկսած՝ <strong className="text-[#0E9F5A]">{formatDram(PRICE_FILTER_MIN)}</strong>
          </span>
          <span className="rounded-lg border border-[#DEF9EC] bg-[#F3FBF7] px-2.5 py-1 text-[#47525A]">
            Մինչև՝ <strong className="tabular-nums text-[#0E9F5A]">{formatDram(roundedPrice)}</strong>
          </span>
        </div>
      </div>

      <div className="mt-5">
        <p className="mb-2 text-xs font-bold text-[#253D4E]">Հատկանիշներ</p>
        <div className="space-y-1">
          {ATTRIBUTE_OPTIONS.map((opt) => {
            const checked = selectedTags.includes(opt.key)
            return (
              <button
                key={opt.key}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggleTag(opt.key)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-[color,background-color,border-color,scale] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  checked
                    ? 'bg-[#F3FBF7] text-[#253D4E]'
                    : 'text-[#47525A] hover:bg-[#F8FAF9] hover:text-[#253D4E]'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border transition-all ${
                    checked
                      ? 'border-[#1FD37F] bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] text-white shadow-xs'
                      : 'border-gray-300 bg-white'
                  }`}
                >
                  {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                </span>
                <span>{opt.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={handleFilter}
        className="btn-primary mt-5 w-full py-2.5 text-xs"
      >
        <Filter className="h-3.5 w-3.5" />
        <span>Ֆիլտրել</span>
      </button>
    </div>
  )
})
