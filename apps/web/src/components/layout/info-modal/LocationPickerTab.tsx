import { Check } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { useDeliveryDistrict, useShopActions } from '~/hooks/useShopStore'
import { closeInfoModal } from '~/store/infoModalStore'

export function LocationPickerTab() {
  const { contact } = useStoreConfig()
  const deliveryDistrict = useDeliveryDistrict()
  const { setDeliveryDistrict } = useShopActions()
  const districts = contact?.deliveryDistricts ?? []

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-extrabold text-[#253D4E]">Առաքման տարածք</h3>
        <p className="mt-1 text-xs text-[#47525A]">
          Ընտրեք ձեր քաղաքը կամ համայնքը՝ առաքման հասցեն արագ լրացնելու համար։
        </p>
      </div>
      {districts.length === 0 ? (
        <div className="rounded-2xl border border-[#ECECEC] bg-[#F8FAF9] p-4 text-center text-xs text-[#47525A]">
          Առաքման տարածքները բեռնված չեն։
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {districts.map((district) => {
            const selected = deliveryDistrict === district
            return (
              <button
                key={district}
                type="button"
                onClick={() => {
                  setDeliveryDistrict(district)
                  closeInfoModal()
                }}
                className={`flex items-center justify-between gap-1 rounded-xl border px-2 py-2 text-left text-[10.5px] font-semibold transition-all min-[360px]:gap-1.5 min-[360px]:px-2.5 min-[360px]:text-[11px] sm:px-3 sm:text-xs ${
                  selected
                    ? 'border-[#1FD37F] bg-[#DEF9EC] text-[#0E9F5A]'
                    : 'border-[#ECECEC] bg-white text-[#253D4E] hover:border-[#BCE3C9]'
                }`}
              >
                <span className="truncate">{district}</span>
                {selected && (
                  <Check className="h-3 w-3 shrink-0 min-[360px]:h-3.5 min-[360px]:w-3.5" />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
