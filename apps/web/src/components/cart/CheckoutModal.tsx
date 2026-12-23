import { useRef, useState } from 'react'
import { X } from 'lucide-react'
import { ModalDialog } from '~/components/common/ModalDialog'
import type { PersistedIdempotencyEntry } from '~/utils/idempotency'
import { CheckoutConfirmStep } from './checkout/CheckoutConfirmStep'
import { CheckoutDoneStep } from './checkout/CheckoutDoneStep'
import { CheckoutFormStep } from './checkout/CheckoutFormStep'
import { useCheckoutFlow } from './checkout/useCheckoutFlow'

interface CheckoutModalProps {
  open: boolean
  onClose: () => void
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

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-[10px] bg-white shadow-2xl sm:max-h-[90dvh]"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#F0F4F2] px-4 py-3.5 sm:px-6 sm:py-4">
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

      <div className="pm-thin-scroll flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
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
            nameInputRef={flow.nameInputRef}
            phoneInputRef={flow.phoneInputRef}
            addressInputRef={flow.addressInputRef}
            website={flow.website}
            name={flow.name}
            phone={flow.phone}
            address={flow.address}
            notes={flow.notes}
            payment={flow.payment}
            location={flow.location}
            locating={flow.locating}
            locationError={flow.locationError}
            fieldErrors={flow.fieldErrors}
            error={flow.error}
            cartTotal={flow.cartTotal}
            submitting={submitting}
            canContinue={flow.canContinue}
            turnstileSiteKey={flow.turnstileConfig.siteKey}
            turnstileMisconfigured={flow.turnstileConfig.misconfigured}
            turnstileResetKey={flow.turnstileResetKey}
            onWebsiteChange={flow.setWebsite}
            onNameChange={flow.handleNameChange}
            onPhoneChange={flow.handlePhoneChange}
            onAddressChange={flow.handleAddressChange}
            onNotesChange={flow.setNotes}
            onPaymentChange={flow.setPayment}
            onDetectLocation={() => void flow.handleDetectLocation()}
            onPickLocation={flow.handlePickLocation}
            onClearLocation={flow.handleClearLocation}
            onTurnstileToken={flow.handleTurnstileToken}
            onTurnstileExpire={flow.handleTurnstileExpire}
            onTurnstileError={flow.handleTurnstileError}
            onSubmit={flow.handleContinueToConfirm}
          />
        )}
      </div>
    </div>
  )
}

export function CheckoutModal({ open, onClose }: CheckoutModalProps) {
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
      ariaLabelledBy="checkout-modal-title"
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
