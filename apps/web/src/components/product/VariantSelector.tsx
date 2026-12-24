import type { ProductVariant } from '~/types/shop'

interface VariantSelectorProps {
  variants: ProductVariant[]
  selectedVariant?: ProductVariant
  onSelect: (variant: ProductVariant) => void
  isHydrated?: boolean
}

export function VariantSelector({
  variants,
  selectedVariant,
  onSelect,
  isHydrated = true,
}: VariantSelectorProps) {
  if (variants.length === 0) return null

  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#47525A]">
        <span>Գույն / տարբերակ՝</span>
        {selectedVariant && (
          <span className="font-bold text-[#1E2F3B]">{selectedVariant.label}</span>
        )}
        {!isHydrated && (
          <span
            data-hydrating-badge="true"
            className="ml-auto text-[11px] font-medium text-[#8A949E]"
          >
            Պատրաստվում է…
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {variants.map((variant) => {
          const isSelected = variant.id === selectedVariant?.id
          const isVarOut = variant.stock <= 0
          return (
            <button
              key={variant.id}
              type="button"
              disabled={!isHydrated}
              aria-pressed={isSelected}
              aria-busy={!isHydrated || undefined}
              data-hydrating={!isHydrated ? 'true' : undefined}
              onClick={() => onSelect(variant)}
              className={`inline-flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-all ${
                !isHydrated
                  ? 'cursor-wait opacity-75'
                  : ''
              } ${
                isSelected
                  ? 'border-[#0E9F5A] bg-[#ECF9F2] text-[#0E9F5A] ring-2 ring-[#0E9F5A]/20'
                  : 'border-[#E5E7EB] bg-white text-[#253D4E] hover:border-[#A8EDCC]'
              } ${isVarOut ? 'opacity-55' : ''}`}
            >
              <span
                className="relative h-4 w-4 shrink-0 rounded-[4px] border border-black/15"
                style={{ backgroundColor: variant.color }}
              >
                {isVarOut && (
                  <span className="pointer-events-none absolute inset-0 m-auto h-[1.5px] w-full -rotate-45 bg-rose-600" />
                )}
              </span>
              <span className={isVarOut ? 'line-through' : ''}>{variant.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
