import type { FormEvent, RefObject } from 'react'
import { PAYMENT_METHOD_OPTIONS } from '~/constants/orders'
import type { CheckoutPaymentMethod, OrderLocation } from '~/types/shop'
import type { DeliveryConfig, DeliveryQuote } from '~/utils/deliveryZones'
import { isValidArmenianPhone } from '~/utils/phone'
import { CheckoutDeliverySection } from './CheckoutDeliverySection'
import { CheckoutLocationField } from './CheckoutLocationField'
import { CheckoutTurnstileBlock } from './CheckoutTurnstileBlock'
import type { FieldErrors } from './types'
import type { AddressSuggestion, MapPoint } from './useCheckoutLocation'

interface CheckoutFormStepProps {
  formId: string
  nameInputRef: RefObject<HTMLInputElement | null>
  phoneInputRef: RefObject<HTMLInputElement | null>
  addressInputRef: RefObject<HTMLInputElement | null>
  website: string
  name: string
  phone: string
  address: string
  notes: string
  payment: CheckoutPaymentMethod
  location: OrderLocation | null
  draftPoint: MapPoint | null
  suggestion: AddressSuggestion | null
  suggestedPreview?: string
  resolvingSuggestion: boolean
  locating: boolean
  locationError: string | null
  deliveryConfig: DeliveryConfig
  selectedDistrict: string
  customDistrict: string
  deliveryQuote: DeliveryQuote
  fieldErrors: FieldErrors
  error: string | null
  turnstileSiteKey: string | null
  turnstileMisconfigured: boolean
  turnstileResetKey: number
  onWebsiteChange: (value: string) => void
  onNameChange: (value: string) => void
  onPhoneChange: (value: string) => void
  onAddressChange: (value: string) => void
  onNotesChange: (value: string) => void
  onPaymentChange: (value: CheckoutPaymentMethod) => void
  onSelectDistrict: (value: string) => void
  onCustomDistrictChange: (value: string) => void
  onSwitchZone: (zone: string) => void
  onDetectLocation: () => void
  onDraftPoint: (lat: number, lng: number) => void
  onConfirmPoint: (fallbackCenter?: MapPoint) => void
  onCancelDraft: () => void
  onClearLocation: () => void
  onApplySuggestion: () => void
  onDismissSuggestion: () => void
  onTurnstileToken: (token: string | null) => void
  onTurnstileExpire: () => void
  onTurnstileError: () => void
  onSubmit: (e: FormEvent) => void
}

export function CheckoutFormStep({
  formId,
  nameInputRef,
  phoneInputRef,
  addressInputRef,
  website,
  name,
  phone,
  address,
  notes,
  payment,
  location,
  draftPoint,
  suggestion,
  suggestedPreview,
  resolvingSuggestion,
  locating,
  locationError,
  deliveryConfig,
  selectedDistrict,
  customDistrict,
  deliveryQuote,
  fieldErrors,
  error,
  turnstileSiteKey,
  turnstileMisconfigured,
  turnstileResetKey,
  onWebsiteChange,
  onNameChange,
  onPhoneChange,
  onAddressChange,
  onNotesChange,
  onPaymentChange,
  onSelectDistrict,
  onCustomDistrictChange,
  onSwitchZone,
  onDetectLocation,
  onDraftPoint,
  onConfirmPoint,
  onCancelDraft,
  onClearLocation,
  onApplySuggestion,
  onDismissSuggestion,
  onTurnstileToken,
  onTurnstileExpire,
  onTurnstileError,
  onSubmit,
}: CheckoutFormStepProps) {
  return (
    <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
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

      <CheckoutDeliverySection
        deliveryConfig={deliveryConfig}
        selectedDistrict={selectedDistrict}
        customDistrict={customDistrict}
        deliveryQuote={deliveryQuote}
        onSelectDistrict={onSelectDistrict}
        onCustomDistrictChange={onCustomDistrictChange}
        onSwitchZone={onSwitchZone}
        onClearLocation={onClearLocation}
      />

      <CheckoutLocationField
        addressInputRef={addressInputRef}
        address={address}
        addressError={fieldErrors.address}
        location={location}
        draftPoint={draftPoint}
        suggestion={suggestion}
        suggestedPreview={suggestedPreview}
        resolvingSuggestion={resolvingSuggestion}
        locating={locating}
        locationError={locationError}
        onAddressChange={onAddressChange}
        onDetectLocation={onDetectLocation}
        onDraftPoint={onDraftPoint}
        onConfirmPoint={onConfirmPoint}
        onCancelDraft={onCancelDraft}
        onClearLocation={onClearLocation}
        onApplySuggestion={onApplySuggestion}
        onDismissSuggestion={onDismissSuggestion}
      />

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
