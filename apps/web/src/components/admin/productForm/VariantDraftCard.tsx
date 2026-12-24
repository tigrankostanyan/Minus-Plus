import { Check, Pipette, Trash2 } from 'lucide-react'
import { ADMIN_INPUT_CLASS } from '../AdminFormControls'
import type { ProductSlideDraft } from './helpers'
import type { ProductVariantDraft } from './ProductVariantsSection'
import { VariantSellingFields } from './VariantSellingFields'

interface VariantDraftCardProps {
  variant: ProductVariantDraft
  index: number
  slides: ProductSlideDraft[]
  imageUrl: string
  getSlideThumbUrl: (slide: ProductSlideDraft | undefined, imageUrl: string) => string
  onUpdate: (idx: number, patch: Partial<ProductVariantDraft>) => void
  onRemove: (idx: number) => void
  onPipetteClick: (idx: number) => Promise<void>
  onToggleSlide: (variantIdx: number, slideIdx: number) => void
}

export function VariantDraftCard({
  variant,
  index: idx,
  slides,
  imageUrl,
  getSlideThumbUrl,
  onUpdate,
  onRemove,
  onPipetteClick,
  onToggleSlide,
}: VariantDraftCardProps) {
  return (
    <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-white p-2.5">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[auto_1fr_92px_auto] sm:items-center">
        <div className="flex items-center gap-1.5">
          <label
            title="Ընտրել գույնը"
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-[#D1D5DB] shadow-2xs"
            style={{ backgroundColor: variant.color }}
          >
            <input
              id={`variant-${variant.id}-color`}
              name={`variants[${idx}].color`}
              type="color"
              value={variant.color}
              onChange={(e) => onUpdate(idx, { color: e.target.value.toUpperCase() })}
              aria-label="Ընտրել գույնը"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          <button
            type="button"
            onClick={() => void onPipetteClick(idx)}
            title="Պիպետկա — վերցնել գույնը նկարից"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] text-[#334155] transition-colors hover:border-[#10B468] hover:bg-[#ECF9F2] hover:text-[#0E9F5A]"
          >
            <Pipette className="h-4 w-4" />
          </button>
        </div>

        <input
          id={`variant-${variant.id}-label`}
          name={`variants[${idx}].label`}
          type="text"
          value={variant.label}
          onChange={(e) => onUpdate(idx, { label: e.target.value })}
          placeholder="Օր․՝ Լիմոն, Ծովային, Կարմիր մրգեր"
          aria-label="Տարբերակի անվանում"
          maxLength={80}
          className={`${ADMIN_INPUT_CLASS} h-9 py-1.5 text-xs`}
        />

        <div className="relative">
          <input
            id={`variant-${variant.id}-stock`}
            name={`variants[${idx}].stock`}
            type="number"
            min={0}
            step={1}
            value={variant.stock}
            onChange={(e) => onUpdate(idx, { stock: e.target.value })}
            placeholder="Քանակ"
            aria-label="Տարբերակի մնացորդը"
            className={`${ADMIN_INPUT_CLASS} h-9 py-1.5 pr-9 text-xs tabular-nums`}
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[#94A3B8]">
            հատ
          </span>
        </div>

        <button
          type="button"
          onClick={() => onRemove(idx)}
          aria-label="Ջնջել տարբերակը"
          title="Ջնջել տարբերակը"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-[#94A3B8] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <VariantSellingFields variant={variant} onChange={(patch) => onUpdate(idx, patch)} />

      {slides.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#F1F5F9] pt-2">
          <span className="mr-1 text-[10.5px] font-semibold text-[#64748B]">
            Նկարներ ({variant.slideIndices.length})՝
          </span>
          {slides.map((s, sIdx) => {
            const thumbSrc = getSlideThumbUrl(s, imageUrl)
            const selected = variant.slideIndices.includes(sIdx)
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => onToggleSlide(idx, sIdx)}
                title={
                  selected
                    ? `Հեռացնել Սլայդ ${sIdx + 1}-ը այս գույնից`
                    : `Կցել Սլայդ ${sIdx + 1}-ը այս գույնին`
                }
                className={`relative h-9 w-9 overflow-hidden rounded-md border bg-[#F8FAFC] transition-all ${
                  selected
                    ? 'border-[#10B468] ring-2 ring-[#10B468]/30'
                    : 'border-[#E5E7EB] opacity-50 hover:opacity-90'
                }`}
              >
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={`Սլայդ ${sIdx + 1}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-[10px] font-bold text-[#94A3B8]">
                    {sIdx + 1}
                  </span>
                )}
                {selected && (
                  <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-[3px] bg-[#10B468] text-white shadow-xs">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
