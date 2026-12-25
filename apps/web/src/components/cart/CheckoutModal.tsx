import { useRef, useState, type RefObject } from 'react'
import { X } from 'lucide-react'
import { ModalDialog } from '~/components/common/ModalDialog'
import { formatDram } from '~/utils/format'
import type { PersistedIdempotencyEntry } from '~/utils/idempotency'
import { CheckoutConfirmStep } from './checkout/CheckoutConfirmStep'
import { CheckoutDoneStep } from './checkout/CheckoutDoneStep'
import { CheckoutFormStep } from './checkout/CheckoutFormStep'
import { useCheckoutFlow } from './checkout/useCheckoutFlow'

interface CheckoutModalProps {
  open: boolean
  onClose: () => void
  returnFocusRef?: RefObject<HTMLElement | null>
}

function CheckoutModalContent({
  open,
  onClose,
  submitting,
  onSubmittingChange,
  onOrderCompleted,
  idempotencyKeyRef,
}: {
  open: boolean
  onClose: () => void
  submitting: boolean
  onSubmittingChange: (next: boolean) => void
  onOrderCompleted: () => void
  idempotencyKeyRef: { current: PersistedIdempotencyEntry | null }
}) {
  const flow = useCheckoutFlow({
    open,
    submitting,
    onSubmittingChange,
    onOrderCompleted,
    idempotencyKeyRef,
  })
  const quote = flow.effectiveQuote
  const footerTotal = Math.max(0, flow.cartSubtotal + (quote ? quote.deliveryFee : 0))
  const deliveryAddress =
    flow.selection.location?.resolvedAddress?.trim() ||
    flow.selection.address.trim() ||
    (flow.selection.location
      ? `${flow.selection.location.lat.toFixed(5)}, ${flow.selection.location.lng.toFixed(5)}`
      : '')
  const deliveryAddressDetails = flow.selection.addressDetails.trim()

  const handleChangeAddress = () => {
    onClose()
    if (typeof document !== 'undefined') {
      requestAnimationFrame(() => {
        document
          .getElementById('cart-delivery-address')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
    }
  }

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="flex max-h-full min-h-0 w-full min-w-0 max-w-md flex-col overflow-hidden rounded-[10px] bg-white shadow-2xl sm:max-h-[90%]"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#F0F4F2] px-4 py-2 sm:px-6 sm:py-3.5">
        <h3 id="checkout-modal-title" className="min-w-0 truncate text-base font-extrabold text-[#253D4E] sm:text-xl">
          {flow.step === 'done'
            ? 'Պատվերը գրանցված է'
            : flow.step === 'confirm'
              ? 'Պատվերի հաստատում'
              : 'Պատվերի ձևակերպում'}
        </h3>
        <button
          type="button"
          disabled={submitting}
          onClick={onClose}
          aria-label="Փակել"
          className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-gray-500 transition-colors hover:bg-gray-100 hover:text-[#253D4E] disabled:pointer-events-none disabled:opacity-40"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        className={`pm-thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 sm:px-6 sm:py-5 ${
          flow.step !== 'form' ? 'pb-[max(1rem,env(safe-area-inset-bottom))]' : ''
        }`}
      >
        {flow.step === 'done' && flow.submittedOrder ? (
          <CheckoutDoneStep
            order={flow.submittedOrder}
            contact={flow.contact}
            onClose={onClose}
          />
        ) : flow.step === 'confirm' && flow.pendingOrder ? (
          <CheckoutConfirmStep
            pendingOrder={flow.pendingOrder}
            submitting={submitting}
            error={flow.error}
            turnstileSiteKey={flow.turnstileConfig.siteKey}
            turnstileMisconfigured={flow.turnstileConfig.misconfigured}
            turnstileResetKey={flow.turnstileResetKey}
            onTurnstileToken={flow.handleTurnstileToken}
            onTurnstileExpire={flow.handleTurnstileExpire}
            onTurnstileError={flow.handleTurnstileError}
            onBack={flow.handleBackToForm}
            onConfirm={() => void flow.handleInstantPlaceOrder()}
          />
        ) : (
          <CheckoutFormStep
            formId="checkout-order-form"
            storeStatus={flow.storeStatus}
            deliveryTimeframe={flow.deliveryTimeframe}
            hasLocation={Boolean(flow.selection.location)}
            deliveryAddress={deliveryAddress}
            deliveryAddressDetails={deliveryAddressDetails}
            quoteError={flow.selection.quoteError}
            nameInputRef={flow.nameInputRef}
            phoneInputRef={flow.phoneInputRef}
            website={flow.website}
            name={flow.name}
            phone={flow.phone}
            notes={flow.notes}
            payment={flow.payment}
            fieldErrors={flow.fieldErrors}
            error={flow.error}
            turnstileSiteKey={flow.turnstileConfig.siteKey}
            turnstileMisconfigured={flow.turnstileConfig.misconfigured}
            turnstileResetKey={flow.turnstileResetKey}
            onDeliveryTimeframeChange={flow.handleDeliveryTimeframeChange}
            onWebsiteChange={flow.setWebsite}
            onNameChange={flow.handleNameChange}
            onPhoneChange={flow.handlePhoneChange}
            onNotesChange={flow.setNotes}
            onPaymentChange={flow.setPayment}
            onChangeAddress={handleChangeAddress}
            onTurnstileToken={flow.handleTurnstileToken}
            onTurnstileExpire={flow.handleTurnstileExpire}
            onTurnstileError={flow.handleTurnstileError}
            onSubmit={flow.handleContinueToConfirm}
          />
        )}
      </div>

      {flow.step === 'form' && (
        <div className="shrink-0 space-y-2.5 border-t border-[#ECECEC] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-3.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs text-[#47525A]">
              <span className="min-w-0 truncate">
                {quote
                  ? `Առաքում (${quote.distanceKm} կմ${quote.source === 'estimate' ? ', մոտավոր' : ''} · ${formatDram(quote.feePerKm)}/կմ)՝`
                  : 'Առաքում՝'}
              </span>
              <span className="shrink-0 whitespace-nowrap font-semibold text-[#253D4E]">
                {flow.selection.quoteError ? (
                  <span className="text-rose-600">Հասանելի չէ</span>
                ) : flow.isWaitingForQuote ? (
                  <span className="text-[#0E9F5A]">Հաշվում ենք երթուղին…</span>
                ) : !quote ? (
                  <span className="text-amber-700">Նշեք քարտեզում</span>
                ) : quote.isFree ? (
                  <span className="text-[#0E9F5A]">Անվճար</span>
                ) : (
                  formatDram(quote.deliveryFee)
                )}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-sm font-extrabold">
              <span>Ընդամենը՝</span>
              <span className="shrink-0 whitespace-nowrap text-[#0E9F5A]">
                {flow.isWaitingForQuote ? 'Հաշվում է…' : formatDram(footerTotal)}
              </span>
            </div>
          </div>
          <button
            type="submit"
            form="checkout-order-form"
            disabled={submitting || !flow.canContinue}
            className="btn-primary w-full rounded-[8px] py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            {flow.isWaitingForQuote ? 'Հաշվում ենք երթուղին…' : 'Շարունակել'}
          </button>
        </div>
      )}
    </div>
  )
}

export function CheckoutModal({ open, onClose, returnFocusRef }: CheckoutModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const [sessionKey, setSessionKey] = useState(0)
  const [prevOpen, setPrevOpen] = useState(open)
  const completedRef = useRef(false)
  const idempotencyKeyRef = useRef<PersistedIdempotencyEntry | null>(null)

  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open && completedRef.current) {
      completedRef.current = false
      setSessionKey((k) => k + 1)
    }
  }

  return (
    <ModalDialog
      open={open}
      disableClose={submitting}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      ariaLabelledBy="checkout-modal-title"
      frameClassName="flex items-center justify-center px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-4"
      contentClassName="flex h-full min-h-0 w-full max-w-md items-center justify-center"
    >
      <CheckoutModalContent
        key={sessionKey}
        open={open}
        onClose={onClose}
        submitting={submitting}
        onSubmittingChange={setSubmitting}
        onOrderCompleted={() => {
          completedRef.current = true
        }}
        idempotencyKeyRef={idempotencyKeyRef}
      />
    </ModalDialog>
  )
}
