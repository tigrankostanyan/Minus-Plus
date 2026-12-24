import { filterCompatiblePackOptions, formatDram, getPackPrice } from '~/utils/format'

interface PackSelectorProps {
  packOptions: string[]
  basePrice: number
  baseUnit: string
  selectedPack: string
  onSelect: (pack: string) => void
  disabled?: boolean
}

export function PackSelector({
  packOptions,
  basePrice,
  baseUnit,
  selectedPack,
  onSelect,
  disabled = false,
}: PackSelectorProps) {
  const compatibleOptions = filterCompatiblePackOptions(baseUnit, packOptions)
  if (compatibleOptions.length <= 1) return null

  return (
    <div className="mt-4 sm:mt-5">
      <span className="block text-xs font-bold text-[#253D4E]">Քաշ / փաթեթավորում</span>
      <div className="mt-2 flex flex-wrap gap-2">
        {compatibleOptions.map((pack) => {
          const packPrice = getPackPrice(basePrice, baseUnit, compatibleOptions, pack)
          const active = selectedPack === pack
          return (
            <button
              key={pack}
              type="button"
              disabled={disabled}
              aria-busy={disabled || undefined}
              data-hydrating={disabled ? 'true' : undefined}
              onClick={() => onSelect(pack)}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all disabled:cursor-wait disabled:opacity-75 ${
                active
                  ? 'border-[#10B468] bg-[#ECF9F2] text-[#0E9F5A] shadow-2xs'
                  : 'border-[#E6EAE8] bg-white text-[#253D4E] hover:border-[#BCE3C9]'
              }`}
            >
              <span>{pack}</span>
              <span className={`text-[11px] font-semibold ${active ? 'text-[#0E9F5A]' : 'text-[#47525A]'}`}>
                · {formatDram(packPrice)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
