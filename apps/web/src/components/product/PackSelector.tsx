import { formatDram, getPackPrice } from '~/utils/format'

interface PackSelectorProps {
  packOptions: string[]
  basePrice: number
  baseUnit: string
  selectedPack: string
  onSelect: (pack: string) => void
}

export function PackSelector({
  packOptions,
  basePrice,
  baseUnit,
  selectedPack,
  onSelect,
}: PackSelectorProps) {
  if (!Array.isArray(packOptions) || packOptions.length === 0) return null

  return (
    <div className="mt-4 sm:mt-5">
      <span className="block text-xs font-bold text-[#253D4E]">Քաշ / փաթեթավորում</span>
      <div className="mt-2 flex flex-wrap gap-2">
        {packOptions.map((pack) => {
          const packPrice = getPackPrice(basePrice, baseUnit, packOptions, pack)
          const active = selectedPack === pack
          return (
            <button
              key={pack}
              type="button"
              onClick={() => onSelect(pack)}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all ${
                active
                  ? 'border-[#1B7A4E] bg-[#ECF9F2] text-[#18754B] shadow-2xs'
                  : 'border-[#E6EAE8] bg-white text-[#253D4E] hover:border-[#BCE3C9]'
              }`}
            >
              <span>{pack}</span>
              <span className={`text-[11px] font-semibold ${active ? 'text-[#18754B]' : 'text-[#59656E]'}`}>
                · {formatDram(packPrice)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
