import type { FormEvent, RefObject } from 'react'
import { AlertCircle, MapPin } from 'lucide-react'
import { PAYMENT_METHOD_OPTIONS } from '~/constants/orders'
import type { CheckoutPaymentMethod } from '~/types/shop'
import { isValidArmenianPhone } from '~/utils/phone'
import type { StoreWorkingStatus } from '~/utils/workingHours'
import { CheckoutPreorderSection } from './CheckoutPreorderSection'
import { CheckoutTurnstileBlock } from './CheckoutTurnstileBlock'
import type { FieldErrors } from './types'

interface CheckoutFormStepProps {
  formId: string
  storeStatus: StoreWorkingStatus
  deliveryTimeframe: string
  hasLocation: boolean
  deliveryAddress: string
  deliveryAddressDetails: string
  quoteError: string | null
  nameInputRef: RefObject<HTMLInputElement | null>
  phoneInputRef: RefObject<HTMLInputElement | null>
  website: string
  name: string
  phone: string
  notes: string
  payment: CheckoutPaymentMethod
  fieldErrors: FieldErrors
  error: string | null
  turnstileSiteKey: string | null
  turnstileMisconfigured: boolean
  turnstileResetKey: number
  onDeliveryTimeframeChange: (value: string) => void
  onWebsiteChange: (value: string) => void
  onNameChange: (value: string) => void
  onPhoneChange: (value: string) => void
  onNotesChange: (value: string) => void
  onPaymentChange: (value: CheckoutPaymentMethod) => void
  onChangeAddress: () => void
  onTurnstileToken: (token: string | null) => void
  onTurnstileExpire: () => void
  onTurnstileError: () => void
  onSubmit: (e: FormEvent) => void
}

export function CheckoutFormStep({
  formId,
  storeStatus,
  deliveryTimeframe,
  hasLocation,
  deliveryAddress,
  deliveryAddressDetails,
  quoteError,
  nameInputRef,
  phoneInputRef,
  website,
  name,
  phone,
  notes,
  payment,
  fieldErrors,
  error,
  turnstileSiteKey,
  turnstileMisconfigured,
  turnstileResetKey,
  onDeliveryTimeframeChange,
  onWebsiteChange,
  onNameChange,
  onPhoneChange,
  onNotesChange,
  onPaymentChange,
  onChangeAddress,
  onTurnstileToken,
  onTurnstileExpire,
  onTurnstileError,
  onSubmit,
}: CheckoutFormStepProps) {
  return (
    <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
      <CheckoutPreorderSection
        storeStatus={storeStatus}
        selectedTimeframe={deliveryTimeframe}
        onSelectTimeframe={onDeliveryTimeframeChange}
        error={fieldErrors.deliveryTimeframe}
      />
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={website}
        onChange={(e) => onWebsiteChange(e.target.value)}
        className="hidden"
      />

      <div>
        <label htmlFor="checkout-name" className="mb-1 block text-xs font-bold text-[#253D4E]">
          Անուն Ազգանուն *
        </label>
        <input
          ref={nameInputRef}
          id="checkout-name"
          name="full_name"
          type="text"
          autoComplete="name"
          required
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={fieldErrors.name ? 'checkout-name-error' : undefined}
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Արամ Սարգսյան"
          className="input-field"
        />
        {fieldErrors.name && (
          <p id="checkout-name-error" role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
            {fieldErrors.name}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="checkout-phone" className="mb-1 block text-xs font-bold text-[#253D4E]">
          Հեռախոսահամար *
        </label>
        <input
          ref={phoneInputRef}
          id="checkout-phone"
          name="phone_number"
          type="tel"
          autoComplete="tel"
          required
          aria-invalid={Boolean(fieldErrors.phone)}
          aria-describedby={fieldErrors.phone ? 'checkout-phone-error' : undefined}
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value)}
          placeholder="091 00 00 00"
          className="input-field"
        />
        {fieldErrors.phone && (
          <p id="checkout-phone-error" role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
            {fieldErrors.phone}
          </p>
        )}
        {!fieldErrors.phone && phone.trim() !== '' && !isValidArmenianPhone(phone) && (
          <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
            Մուտքագրեք վավեր հեռախոսահամար
          </p>
        )}
      </div>

      <div>
        <span className="mb-1 block text-xs font-bold text-[#253D4E]">
          Առաքման հասցե *
        </span>
        {quoteError ? (
          <div
            role="alert"
            className="flex items-start justify-between gap-2.5 rounded-[8px] border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"
          >
            <div className="flex min-w-0 items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 space-y-0.5">
                {deliveryAddress && (
                  <p className="break-words font-semibold text-[#253D4E]">{deliveryAddress}</p>
                )}
                <p className="font-semibold">{quoteError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onChangeAddress}
              className="shrink-0 rounded-[6px] border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 transition-colors hover:bg-rose-100"
            >
              Փոխել
            </button>
          </div>
        ) : !hasLocation ? (
          <div className="flex items-center justify-between gap-2.5 rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
            <div className="flex min-w-0 items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span className="font-semibold">
                Առաքման հասցեն ընտրված չէ զամբյուղի էջում
              </span>
            </div>
            <button
              type="button"
              onClick={onChangeAddress}
              className="shrink-0 rounded-[6px] bg-amber-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-amber-700"
            >
              Ընտրել հասցեն
            </button>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-2.5 rounded-[8px] border border-[#BCE3C9] bg-[#F3FBF7] px-3 py-2.5 text-xs">
            <div className="flex min-w-0 items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0E9F5A]" />
              <div className="min-w-0">
                <p className="break-words font-bold text-[#253D4E]">
                  {deliveryAddress || 'Քարտեզում նշված կետ'}
                </p>
                {deliveryAddressDetails && (
                  <p className="mt-0.5 break-words text-[11px] font-medium text-[#47525A]">
                    {deliveryAddressDetails}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onChangeAddress}
              className="shrink-0 rounded-[6px] px-2 py-1 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-white"
            >
              Փոխել
            </button>
          </div>
        )}
        {fieldErrors.address && (
          <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
            {fieldErrors.address}
          </p>
        )}
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-bold text-[#253D4E]">
          Վճարման եղանակ
        </span>
        <div className="grid grid-cols-2 gap-2">
          {PAYMENT_METHOD_OPTIONS.map((opt) => {
            const selected = payment === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onPaymentChange(opt.value)}
                className={`rounded-[8px] border px-2.5 py-2.5 text-center text-xs font-bold transition-colors ${
                  selected
                    ? 'border-[#1FD37F] bg-[#DEF9EC] text-[#0E9F5A]'
                    : 'border-[#ECECEC] bg-white text-[#47525A] hover:border-[#BCE3C9] hover:text-[#253D4E]'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label htmlFor="checkout-notes" className="mb-1 block text-xs font-bold text-[#253D4E]">
          Նշումներ (ոչ պարտադիր)
        </label>
        <textarea
          id="checkout-notes"
          name="notes"
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Մուտք, հարկ, դոմոֆոն կամ այլ մանրամասներ…"
          className="input-field resize-none"
        />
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
          className="rounded-[8px] bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
        >
          {error}
        </p>
      )}
    </form>
  )
}
