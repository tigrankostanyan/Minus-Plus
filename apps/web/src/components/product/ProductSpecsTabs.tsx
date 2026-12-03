import { useState } from 'react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import type { Product } from '~/types/shop'
import { formatDram } from '~/utils/format'

interface ProductSpecsTabsProps {
  product: Product
}

export function ProductSpecsTabs({ product }: ProductSpecsTabsProps) {
  const [tab, setTab] = useState<'specs' | 'description' | 'delivery'>('specs')
  const { contact } = useStoreConfig()
  const freeThreshold = contact?.freeDeliveryThreshold ?? 0
  const deliveryFee = contact?.deliveryFee ?? 0

  const specRows = [
    { label: 'Քաշ / ծավալ', value: product.specs.weight },
    { label: 'Ծագման երկիր', value: product.specs.origin },
    { label: 'Պահպանման ժամկետ', value: product.specs.shelfLife },
    { label: 'Պահպանման պայմաններ', value: product.specs.storage },
    ...(product.specs.calories
      ? [{ label: 'Կալորիականություն', value: product.specs.calories }]
      : []),
  ].filter((row) => typeof row.value === 'string' && row.value.trim().length > 0)

  return (
    <div className="mt-8 rounded-2xl border border-[#ECECEC] bg-white p-4 sm:mt-10 sm:rounded-3xl sm:p-6 md:p-8">
      <div className="relative border-b border-[#ECECEC]">
        <div className="flex items-center gap-2 overflow-x-auto pb-3.5 pr-6 sm:flex-wrap sm:overflow-visible sm:pb-4 sm:pr-0">
          {[
            { id: 'specs', label: 'Բնութագրեր և պահպանում' },
            { id: 'description', label: 'Մանրամասն նկարագրություն' },
            { id: 'delivery', label: 'Առաքում և վճարում' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors sm:px-4 sm:text-sm ${
                tab === item.id
                  ? 'border-[#3BB77E] bg-[#DEF9EC] text-[#18754B]'
                  : 'border-[#ECECEC] bg-white text-[#59656E] hover:border-[#BCE3C9] hover:text-[#253D4E]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 bottom-1 w-7 bg-gradient-to-l from-white to-transparent sm:hidden"
        />
      </div>

      <div className="mt-6 text-sm text-[#4B5862]">
        {tab === 'specs' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {specRows.map((row) => (
              <div
                key={row.label}
                className="flex flex-col gap-0.5 rounded-xl border border-[#F2F3F4] bg-[#F8FAF9] px-3.5 py-3 text-xs min-[360px]:flex-row min-[360px]:items-center min-[360px]:justify-between min-[360px]:gap-2 sm:px-4 sm:text-sm"
              >
                <span className="text-[#59656E]">{row.label}</span>
                <span className="font-bold text-[#253D4E]">{row.value}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'description' && (
          <p className="leading-relaxed">
            {product.description} Ապրանքը անցնում է ամենօրյա որակի վերահսկողություն «Plus-Minus»
            սուպերմարկետի պահեստներում՝ ապահովելով թարմ տեսք և համային լավագույն հատկանիշներ։
          </p>
        )}

        {tab === 'delivery' && (
          <ul className="list-disc space-y-2 pl-5 leading-relaxed">
            {freeThreshold > 0 ? (
              <li>
                Անվճար առաքում՝ {formatDram(freeThreshold)} և ավելի պատվերների դեպքում։
              </li>
            ) : (
              <li>Անվճար առաքում բոլոր պատվերների համար։</li>
            )}
            {deliveryFee > 0 && freeThreshold > 0 && (
              <li>
                Մինչև {formatDram(freeThreshold)} պատվերների առաքման արժեքը կազմում է{' '}
                {formatDram(deliveryFee)}։
              </li>
            )}
            <li>Վճարումը կարող եք կատարել կանխիկ (առաքիչին), Idram կամ Telcell համակարգերով։</li>
          </ul>
        )}
      </div>
    </div>
  )
}
