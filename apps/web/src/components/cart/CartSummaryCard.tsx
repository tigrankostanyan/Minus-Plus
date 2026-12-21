import { memo } from 'react'
import { ArrowRight, Truck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import {
  useCartTotals,
  useDeliveryDistrict,
  useDeliveryRules,
} from '~/hooks/useShopStore'
import { formatDram } from '~/utils/format'

interface CartSummaryCardProps {
  onCheckout: () => void
}

export const CartSummaryCard = memo(function CartSummaryCard({
  onCheckout,
}: CartSummaryCardProps) {
  const { contact } = useStoreConfig()
  const { cartSubtotal, deliveryFee, cartTotal } = useCartTotals()
  const deliveryRules = useDeliveryRules()
  const deliveryDistrict = useDeliveryDistrict()

  const freeThreshold = contact?.freeDeliveryThreshold ?? deliveryRules.freeDeliveryThreshold
  const remainingForFree = freeThreshold > 0 ? Math.max(0, freeThreshold - cartSubtotal) : 0
  const progress =
    freeThreshold > 0
      ? Math.min(100, Math.round((cartSubtotal / freeThreshold) * 100))
      : 100

  return (
    <aside className="space-y-5 rounded-[10px] border border-[#ECECEC] bg-white p-4 shadow-xs sm:p-6">
      <h2 className="widget-title">Պատվերի ամփոփում</h2>

      {freeThreshold > 0 && (
        <div className="rounded-xl bg-[#F3FBF7] p-3.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#253D4E]">
            <Truck className="h-4 w-4 shrink-0 text-[#0E9F5A]" />
            {remainingForFree === 0 ? (
              <span className="text-[#0E9F5A]">Դուք ստանում եք անվճար առաքում</span>
            ) : (
              <span>
                Անվճար առաքման համար մնացել է{' '}
                <strong className="whitespace-nowrap">{formatDram(remainingForFree)}</strong>
              </span>
            )}
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
            <div
              className="h-full rounded-full bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="space-y-2.5 border-t border-[#ECECEC] pt-4 text-sm">
        <div className="flex items-center justify-between gap-3 text-[#47525A]">
          <span>Ապրանքների արժեքը</span>
          <strong className="shrink-0 whitespace-nowrap text-[#253D4E]">{formatDram(cartSubtotal)}</strong>
        </div>
        <div className="flex items-center justify-between gap-3 text-[#47525A]">
          <span className="min-w-0 truncate">
            {deliveryDistrict ? `Առաքում (${deliveryDistrict})` : 'Առաքում'}
          </span>
          <strong className="shrink-0 whitespace-nowrap text-[#253D4E]">
            {deliveryFee === 0 ? 'Անվճար' : formatDram(deliveryFee)}
          </strong>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-[#ECECEC] pt-3 text-base font-extrabold text-[#253D4E]">
          <span>Ընդամենը վճարման</span>
          <span className="shrink-0 whitespace-nowrap text-[#0E9F5A]">{formatDram(cartTotal)}</span>
        </div>
      </div>

      <button
        type="button"
        disabled={cartSubtotal <= 0}
        onClick={onCheckout}
        className={`w-full rounded-[8px] py-3.5 text-sm ${
          cartSubtotal <= 0
            ? 'cursor-not-allowed border border-gray-200 bg-gray-100 font-semibold text-gray-400'
            : 'btn-primary'
        }`}
      >
        <span>{cartSubtotal <= 0 ? 'Առկա ապրանքներ չկան' : 'Ձևակերպել պատվերը'}</span>
        {cartSubtotal > 0 && <ArrowRight className="h-4 w-4" />}
      </button>
    </aside>
  )
})
