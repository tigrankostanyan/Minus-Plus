import { Layers, Plus, Sparkles } from 'lucide-react'
import type { ProductSlideDraft } from './helpers'
import type { ProductVariantDraft } from './ProductVariantsSection'

export type ProductEditorTab = 'base' | number

interface ProductVariantTabBarProps {
  activeTab: ProductEditorTab
  onSelectTab: (tab: ProductEditorTab) => void
  variants: ProductVariantDraft[]
  slides: ProductSlideDraft[]
  onAddVariant: () => void
  onCreateFromAllSlides: () => void
}

export function ProductVariantTabBar({
  activeTab,
  onSelectTab,
  variants,
  slides,
  onAddVariant,
  onCreateFromAllSlides,
}: ProductVariantTabBarProps) {
  const totalStock = variants.reduce(
    (sum, v) => sum + Math.max(0, Math.trunc(Number(v.stock) || 0)),
    0,
  )

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSelectTab('base')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
            activeTab === 'base'
              ? 'bg-[#10B468] text-white shadow-xs'
              : 'bg-white text-[#334155] border border-[#E5E7EB] hover:border-[#10B468] hover:text-[#0E9F5A]'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Հիմնական</span>
        </button>

        {variants.map((variant, idx) => {
          const isSelected = activeTab === idx
          return (
            <button
              key={variant.id}
              type="button"
              onClick={() => onSelectTab(idx)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                isSelected
                  ? 'bg-[#1A2433] text-white shadow-xs'
                  : 'bg-white text-[#334155] border border-[#E5E7EB] hover:border-[#10B468] hover:text-[#0E9F5A]'
              }`}
            >
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20"
                style={{ backgroundColor: variant.color }}
              />
              <span className="max-w-[140px] truncate">
                {variant.label.trim() || `Տարբերակ ${idx + 1}`}
              </span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-[#F1F5F9] text-[#64748B]'
                }`}
              >
                {Math.max(0, Math.trunc(Number(variant.stock) || 0))}
              </span>
            </button>
          )
        })}

        <button
          type="button"
          onClick={onAddVariant}
          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#10B468]/60 bg-[#ECF9F2]/60 px-2.5 py-1.5 text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#ECF9F2]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Ավելացնել գույն</span>
        </button>

        {variants.length === 0 && slides.length > 1 && (
          <button
            type="button"
            onClick={onCreateFromAllSlides}
            className="inline-flex items-center gap-1 rounded-lg border border-[#A8EDCC] bg-[#ECF9F2] px-2.5 py-1.5 text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#D8F3E5]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Ստեղծել {slides.length} սլայդից</span>
          </button>
        )}
      </div>

      {variants.length > 0 && (
        <span className="px-1.5 text-[11px] font-semibold text-[#64748B] tabular-nums">
          Ընդամենը՝ <strong className="text-[#0E9F5A]">{totalStock} հատ</strong>
        </span>
      )}
    </div>
  )
}
