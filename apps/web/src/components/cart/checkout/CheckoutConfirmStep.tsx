import { ArrowLeft, Loader2, Phone, ShieldCheck } from 'lucide-react'
import { getPaymentMethodLabel } from '~/constants/orders'
import { formatDram } from '~/utils/format'
import { CheckoutTurnstileBlock } from './CheckoutTurnstileBlock'
import type { PendingOrderPayload } from './types'

interface CheckoutConfirmStepProps {
  pendingOrder: PendingOrderPayload
  submitting: boolean
  error: string | null
  turnstileSiteKey: string | null
  turnstileMisconfigured: boolean
  turnstileResetKey: number
  onTurnstileToken: (token: string | null) => void
  onTurnstileExpire: () => void
  onTurnstileError: () => void
  onBack: () => void
  onConfirm: () => void
}

export function CheckoutConfirmStep({
  pendingOrder,
  submitting,
  error,
  turnstileSiteKey,
  turnstileMisconfigured,
  turnstileResetKey,
  onTurnstileToken,
  onTurnstileExpire,
  onTurnstileError,
  onBack,
  onConfirm,
}: CheckoutConfirmStepProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-[10px] border border-[#BCE3C9] bg-[#F3FBF7] p-4 text-center">
        <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-[8px] bg-[#DEF9EC] text-[#0E9F5A]">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <p className="text-xs font-semibold text-[#4B5862]">
          Ստուգեք Ձեր հեռախոսահամարը և պատվերի տվյալները
        </p>
        <p className="mt-1 inline-flex items-center gap-1.5 text-base font-extrabold text-[#253D4E]">
          <Phone className="h-4 w-4 text-[#0E9F5A]" />
          <span>{pendingOrder.phone}</span>
        </p>
      </div>

      {pendingOrder.priceChanged && (
        <div
          role="alert"
          className="rounded-[10px] border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900"
        >
          Պատվերի գումարը կամ առաքման արժեքը թարմացվել է։ Ստուգեք նոր տվյալները և կրկին սեղմեք
          «Հաստատել պատվերը»։
        </div>
      )}

      <div className="space-y-2 rounded-[10px] border border-[#ECECEC] bg-[#F8FAF9] p-3.5 text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-[#47525A]">Անուն Ազգանուն՝</span>
          <span className="text-right font-bold text-[#253D4E]">
            {pendingOrder.customerName}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#47525A]">Հեռախոսահամար՝</span>
          <span className="text-right font-bold text-[#253D4E]">{pendingOrder.phone}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#47525A]">Հասցե՝</span>
          <span className="text-right font-semibold text-[#253D4E]">
            {pendingOrder.address}
          </span>
        </div>
        {pendingOrder.deliveryDistanceKm !== undefined && (
          <div className="flex justify-between gap-2">
            <span className="text-[#47525A]">Հեռավորություն՝</span>
            <span className="text-right font-bold tabular-nums text-[#0E9F5A]">
              {pendingOrder.deliveryDistanceKm} կմ
              {pendingOrder.deliveryDistanceSource === 'estimate' ? ' (մոտավոր)' : ''}
              {pendingOrder.deliveryFeePerKm
                ? ` · ${formatDram(pendingOrder.deliveryFeePerKm)}/կմ`
                : ''}
            </span>
          </div>
        )}
        {pendingOrder.location && (
          <div className="flex justify-between gap-2">
            <span className="text-[#47525A]">Քարտեզի կետ՝</span>
            <span className="text-right font-semibold tabular-nums text-[#0E9F5A]">
              {pendingOrder.location.lat.toFixed(5)}, {pendingOrder.location.lng.toFixed(5)}
            </span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span className="text-[#47525A]">Վճարում՝</span>
          <span className="font-bold text-[#0E9F5A]">
            {getPaymentMethodLabel(pendingOrder.payment)}
          </span>
        </div>
        {pendingOrder.deliveryTimeframe && (
          <div className="flex justify-between gap-2 border-t border-[#E6ECE9] pt-2">
            <span className="text-[#47525A]">Առաքման ժամ՝</span>
            <span className="text-right font-extrabold text-amber-800">
              {pendingOrder.deliveryTimeframe}
            </span>
          </div>
        )}
        {pendingOrder.notes && (
          <div className="border-t border-[#E6ECE9] pt-2">
            <span className="block text-[#47525A]">Նշում՝</span>
            <p className="mt-0.5 font-medium text-[#253D4E]">{pendingOrder.notes}</p>
          </div>
        )}
      </div>

      <div className="space-y-2 rounded-[10px] border border-[#ECECEC] bg-white p-3.5 text-xs">
        <div className="flex justify-between text-[#47525A]">
          <span>Ապրանքներ ({pendingOrder.totalItemsCount} հատ)՝</span>
          <span className="font-semibold text-[#253D4E]">
            {formatDram(pendingOrder.subtotal)}
          </span>
        </div>
        <div className="flex justify-between text-[#47525A]">
          <span>
            {pendingOrder.deliveryDistanceKm !== undefined
              ? `Առաքում (${pendingOrder.deliveryDistanceKm} կմ${pendingOrder.deliveryDistanceSource === 'estimate' ? ', մոտավոր' : ''})՝`
              : 'Առաքում՝'}
          </span>
          <span className="font-semibold text-[#253D4E]">
            {pendingOrder.deliveryFee > 0 ? formatDram(pendingOrder.deliveryFee) : 'Անվճար'}
          </span>
        </div>
        <div className="flex justify-between border-t border-[#ECECEC] pt-2 text-sm font-extrabold text-[#253D4E]">
          <span>Ընդամենը՝</span>
          <span className="text-[#0E9F5A]">{formatDram(pendingOrder.total)}</span>
        </div>
      </div>

      <CheckoutTurnstileBlock
        siteKey={turnstileSiteKey}
        misconfigured={turnstileMisconfigured}
        resetKey={turnstileResetKey}
        hasError={Boolean(error)}
        onToken={onTurnstileToken}
        onExpire={onTurnstileExpire}
        onError={onTurnstileError}
      />

      {error && (
        <p
          role="alert"
          className="rounded-[8px] bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700"
        >
          {error}
        </p>
      )}

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={submitting}
          onClick={onBack}
          className="btn-milk inline-flex items-center justify-center gap-1.5 rounded-[8px] px-4 py-3 text-xs disabled:opacity-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Փոխել</span>
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={onConfirm}
          className="btn-primary flex-1 rounded-[8px] py-3 text-sm disabled:cursor-wait disabled:opacity-75"
        >
          {submitting ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Գրանցվում է…</span>
            </span>
          ) : (
            'Հաստատել պատվերը'
          )}
        </button>
      </div>
    </div>
  )
}
