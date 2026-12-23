import type { FormEvent, RefObject } from 'react'
import { PAYMENT_METHOD_OPTIONS } from '~/constants/orders'
import type { CheckoutPaymentMethod, OrderLocation } from '~/types/shop'
import { formatDram } from '~/utils/format'
import { isValidArmenianPhone } from '~/utils/phone'
import { CheckoutLocationField } from './CheckoutLocationField'
import { CheckoutTurnstileBlock } from './CheckoutTurnstileBlock'
import type { FieldErrors } from './types'

interface CheckoutFormStepProps {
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
  locating: boolean
  locationError: string | null
  fieldErrors: FieldErrors
  error: string | null
  cartTotal: number
  submitting: boolean
  canContinue: boolean
  turnstileSiteKey: string | null
  turnstileMisconfigured: boolean
  turnstileResetKey: number
  onWebsiteChange: (value: string) => void
  onNameChange: (value: string) => void
  onPhoneChange: (value: string) => void
  onAddressChange: (value: string) => void
  onNotesChange: (value: string) => void
  onPaymentChange: (value: CheckoutPaymentMethod) => void
  onDetectLocation: () => void
  onPickLocation: (lat: number, lng: number) => void
  onClearLocation: () => void
  onTurnstileToken: (token: string | null) => void
  onTurnstileExpire: () => void
  onTurnstileError: () => void
  onSubmit: (e: FormEvent) => void
}

export function CheckoutFormStep({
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
  locating,
  locationError,
  fieldErrors,
  error,
  cartTotal,
  submitting,
  canContinue,
  turnstileSiteKey,
  turnstileMisconfigured,
  turnstileResetKey,
  onWebsiteChange,
  onNameChange,
  onPhoneChange,
  onAddressChange,
  onNotesChange,
  onPaymentChange,
  onDetectLocation,
  onPickLocation,
  onClearLocation,
  onTurnstileToken,
  onTurnstileExpire,
  onTurnstileError,
  onSubmit,
}: CheckoutFormStepProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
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

      <CheckoutLocationField
        addressInputRef={addressInputRef}
        address={address}
        addressError={fieldErrors.address}
        location={location}
        locating={locating}
        locationError={locationError}
        onAddressChange={onAddressChange}
        onDetectLocation={onDetectLocation}
        onPickLocation={onPickLocation}
        onClearLocation={onClearLocation}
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
          placeholder="Մուտք, հարկ, դոմոֆոն կամ այլ մանրամասներ..."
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

      <div className="flex items-center justify-between gap-2 border-t border-[#ECECEC] pt-3 text-sm font-extrabold">
        <span>Ընդամենը՝</span>
        <span className="shrink-0 whitespace-nowrap text-[#0E9F5A]">
          {formatDram(cartTotal)}
        </span>
      </div>

      <button
        type="submit"
        disabled={submitting || !canContinue}
        className="btn-primary w-full rounded-[8px] py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
      >
        Շարունակել
      </button>
    </form>
  )
}
