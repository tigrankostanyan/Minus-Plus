import { memo, useMemo, type RefObject } from 'react'
import { ArrowRight, Clock, Loader2, Truck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { useCartTotals } from '~/hooks/useShopStore'
import {
  resolveEffectiveDeliveryQuote,
  useDeliverySelection,
} from '~/store/deliveryLocationStore'
import { getFreeDeliveryMaxKm } from '~/utils/deliveryDistance'
import { formatDram } from '~/utils/format'
import { getStoreWorkingStatus } from '~/utils/workingHours'
import { DeliveryMapSelector } from './DeliveryMapSelector'

interface CartSummaryCardProps {
  onCheckout: () => void
  checkoutButtonRef?: RefObject<HTMLButtonElement | null>
}

export const CartSummaryCard = memo(function CartSummaryCard({
  onCheckout,
  checkoutButtonRef,
}: CartSummaryCardProps) {
  const { contact } = useStoreConfig()
  const { cartSubtotal } = useCartTotals()
  const selection = useDeliverySelection()

  const quote = resolveEffectiveDeliveryQuote({
    location: selection.location,
    serverQuote: selection.serverQuote,
    contact,
    subtotal: cartSubtotal,
  })

  const freeThreshold = Math.max(0, Number(contact?.freeDeliveryThreshold ?? 0))
  const freeMaxKm = getFreeDeliveryMaxKm(contact)
  const remainingForFree = freeThreshold > 0 ? Math.max(0, freeThreshold - cartSubtotal) : 0
  const progress =
    freeThreshold > 0
      ? Math.min(100, Math.round((cartSubtotal / freeThreshold) * 100))
      : 100

  const isWaitingForQuote =
    Boolean(selection.location) && !selection.quoteError && (selection.quoting || !quote)
  const deliveryFee = quote ? quote.deliveryFee : 0
  const cartTotal = Math.max(0, cartSubtotal + deliveryFee)
  const storeStatus = useMemo(
    () => getStoreWorkingStatus(contact?.workingHours?.daily),
    [contact?.workingHours?.daily],
  )

  return (
    <aside className="min-w-0 space-y-4 rounded-[10px] border border-[#ECECEC] bg-white p-4 shadow-xs sm:p-5">
      <h2 className="widget-title">Պատվերի ամփոփում</h2>

      {freeThreshold > 0 && (
        <div className="rounded-xl bg-[#F3FBF7] p-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#253D4E]">
            <Truck className="h-4 w-4 shrink-0 text-[#0E9F5A]" />
            {remainingForFree === 0 ? (
              freeMaxKm && quote && !quote.isFree ? (
                <span className="text-amber-800">
                  Անվճար առաքումը գործում է մինչև {freeMaxKm} կմ հեռավորության համար
                </span>
              ) : (
                <span className="text-[#0E9F5A]">
                  Դուք ստանում եք անվճար առաքում
                  {freeMaxKm ? ` (մինչև ${freeMaxKm} կմ)` : ''}
                </span>
              )
            ) : (
              <span>
                Անվճար առաքման համար մնացել է{' '}
                <strong className="whitespace-nowrap">{formatDram(remainingForFree)}</strong>
                {freeMaxKm ? ` (մինչև ${freeMaxKm} կմ)` : ''}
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

      <div className="border-t border-[#ECECEC] pt-3.5">
        <DeliveryMapSelector
          contact={contact}
          subtotal={cartSubtotal}
          compact
          defaultMapExpanded
        />
      </div>

      <div className="space-y-2.5 border-t border-[#ECECEC] pt-3.5 text-sm">
        <div className="flex items-center justify-between gap-3 text-[#47525A]">
          <span>Ապրանքների արժեքը</span>
          <strong className="shrink-0 whitespace-nowrap text-[#253D4E]">
            {formatDram(cartSubtotal)}
          </strong>
        </div>
        <div className="flex items-center justify-between gap-3 text-[#47525A]">
          <span className="min-w-0 truncate">
            {quote
              ? `Առաքում (${quote.distanceKm} կմ${quote.source === 'estimate' ? ', մոտավոր' : ''})`
              : 'Առաքում'}
          </span>
          <strong className="shrink-0 whitespace-nowrap text-[#253D4E]">
            {selection.quoteError ? (
              <span className="text-xs font-semibold text-rose-600">Հասանելի չէ</span>
            ) : isWaitingForQuote ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E9F5A]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Հաշվում է…</span>
              </span>
            ) : !quote ? (
              <span className="text-xs font-semibold text-[#64748B]">Նշեք քարտեզում</span>
            ) : quote.isFree ? (
              <span className="text-[#0E9F5A]">Անվճար</span>
            ) : (
              formatDram(deliveryFee)
            )}
          </strong>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-[#ECECEC] pt-3 text-base font-extrabold text-[#253D4E]">
          <span>Ընդամենը վճարման</span>
          <span className="shrink-0 whitespace-nowrap text-[#0E9F5A]">
            {isWaitingForQuote ? 'Հաշվում է…' : formatDram(cartTotal)}
          </span>
        </div>
      </div>

      {!storeStatus.isOpenNow && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="min-w-0 space-y-0.5">
            <p className="font-bold">Խանութն այս պահին փակ է ({storeStatus.hoursLabel})</p>
            <p className="text-[11px] leading-snug text-amber-900/90">
              Կարող եք ձևակերպել նախնական պատվեր՝ ընտրելով առաքման ժամը ({storeStatus.nextDeliveryDayLabel.toLowerCase()})։
            </p>
          </div>
        </div>
      )}

      <button
        ref={checkoutButtonRef}
        type="button"
        disabled={cartSubtotal <= 0 || isWaitingForQuote}
        onClick={onCheckout}
        className={`w-full rounded-[8px] py-3.5 text-sm ${
          cartSubtotal <= 0 || isWaitingForQuote
            ? 'cursor-not-allowed border border-gray-200 bg-gray-100 font-semibold text-gray-400'
            : 'btn-primary'
        }`}
      >
        <span>
          {cartSubtotal <= 0
            ? 'Առկա ապրանքներ չկան'
            : isWaitingForQuote
              ? 'Հաշվում ենք երթուղին…'
              : !storeStatus.isOpenNow
                ? 'Ձևակերպել նախնական պատվեր'
                : 'Ձևակերպել պատվերը'}
        </span>
        {cartSubtotal > 0 && !isWaitingForQuote && <ArrowRight className="h-4 w-4" />}
      </button>
    </aside>
  )
})
