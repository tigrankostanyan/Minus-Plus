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
  const { locationState } = flow

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="flex max-h-full min-h-0 w-full max-w-md flex-col overflow-hidden rounded-[10px] bg-white shadow-2xl sm:max-h-[90%]"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#F0F4F2] px-4 py-3 sm:px-6 sm:py-4">
        <h3 id="checkout-modal-title" className="text-base font-extrabold text-[#253D4E] sm:text-xl">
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
          className="shrink-0 rounded-[8px] p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-[#253D4E] disabled:pointer-events-none disabled:opacity-40"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="pm-thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 sm:px-6 sm:py-5">
        {flow.step === 'done' && flow.submittedOrder ? (
          <CheckoutDoneStep order={flow.submittedOrder} onClose={onClose} />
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
            nameInputRef={flow.nameInputRef}
            phoneInputRef={flow.phoneInputRef}
            addressInputRef={flow.addressInputRef}
            website={flow.website}
            name={flow.name}
            phone={flow.phone}
            address={flow.address}
            notes={flow.notes}
            payment={flow.payment}
            location={locationState.location}
            draftPoint={locationState.draftPoint}
            suggestion={locationState.suggestion}
            suggestedPreview={flow.suggestedPreview}
            resolvingSuggestion={locationState.resolvingSuggestion}
            locating={locationState.locating}
            locationError={locationState.locationError}
            deliveryConfig={flow.deliveryState.deliveryConfig}
            selectedDistrict={flow.deliveryState.selectedDistrict}
            customDistrict={flow.deliveryState.customDistrict}
            deliveryQuote={flow.deliveryQuote}
            fieldErrors={flow.fieldErrors}
            error={flow.error}
            turnstileSiteKey={flow.turnstileConfig.siteKey}
            turnstileMisconfigured={flow.turnstileConfig.misconfigured}
            turnstileResetKey={flow.turnstileResetKey}
            onWebsiteChange={flow.setWebsite}
            onNameChange={flow.handleNameChange}
            onPhoneChange={flow.handlePhoneChange}
            onAddressChange={flow.handleAddressChange}
            onNotesChange={flow.setNotes}
            onPaymentChange={flow.setPayment}
            onSelectDistrict={flow.deliveryState.handleSelectDistrict}
            onCustomDistrictChange={flow.deliveryState.handleCustomDistrictChange}
            onSwitchZone={flow.deliveryState.handleSwitchToDetectedZone}
            onDetectLocation={() => void locationState.handleDetectLocation()}
            onDraftPoint={locationState.handleDraftPoint}
            onConfirmPoint={locationState.handleConfirmPoint}
            onCancelDraft={locationState.handleCancelDraft}
            onClearLocation={locationState.handleClearLocation}
            onApplySuggestion={flow.handleApplySuggestion}
            onDismissSuggestion={locationState.handleDismissSuggestion}
            onTurnstileToken={flow.handleTurnstileToken}
            onTurnstileExpire={flow.handleTurnstileExpire}
            onTurnstileError={flow.handleTurnstileError}
            onSubmit={flow.handleContinueToConfirm}
          />
        )}
      </div>

      {flow.step === 'form' && (
        <div className="shrink-0 space-y-2.5 border-t border-[#ECECEC] bg-white px-4 py-3 sm:px-6 sm:py-3.5">
          {flow.deliveryQuote.status === 'standard' ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs text-[#47525A]">
                <span className="truncate">Առաքում ({flow.deliveryQuote.zone})՝</span>
                <span className="shrink-0 whitespace-nowrap font-semibold text-[#253D4E]">
                  {flow.deliveryQuote.deliveryFee > 0
                    ? formatDram(flow.deliveryQuote.deliveryFee)
                    : 'Անվճար'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-sm font-extrabold">
                <span>Ընդամենը՝</span>
                <span className="shrink-0 whitespace-nowrap text-[#0E9F5A]">
                  {formatDram(flow.deliveryQuote.total)}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs text-[#47525A]">
                <span>Ապրանքներ՝</span>
                <span className="shrink-0 whitespace-nowrap font-bold text-[#253D4E]">
                  {formatDram(flow.cartSubtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-800">
                <span>Առաքում՝</span>
                <span className="shrink-0">Ճշտվում է անհատապես</span>
              </div>
            </div>
          )}
          <button
            type="submit"
            form="checkout-order-form"
            disabled={submitting || !flow.canContinue}
            className="btn-primary w-full rounded-[8px] py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            Շարունակել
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
      frameClassName="flex items-center justify-center p-2 sm:p-4"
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
