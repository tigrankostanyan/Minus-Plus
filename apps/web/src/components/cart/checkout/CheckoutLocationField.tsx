import { useState, type RefObject } from 'react'
import { Check, Loader2, LocateFixed, Map, MapPin, RefreshCw, Trash2, X } from 'lucide-react'
import type { OrderLocation } from '~/types/shop'
import type { AddressSuggestion, MapPoint } from './useCheckoutLocation'
import { DEFAULT_MAP_CENTER, InteractiveMapPicker } from './InteractiveMapPicker'

interface CheckoutLocationFieldProps {
  addressInputRef: RefObject<HTMLInputElement | null>
  address: string
  addressError?: string
  location: OrderLocation | null
  draftPoint: MapPoint | null
  suggestion: AddressSuggestion | null
  suggestedPreview?: string
  resolvingSuggestion: boolean
  locating: boolean
  locationError: string | null
  onAddressChange: (value: string) => void
  onDetectLocation: () => void
  onDraftPoint: (lat: number, lng: number) => void
  onConfirmPoint: (fallbackCenter?: MapPoint) => void
  onCancelDraft: () => void
  onClearLocation: () => void
  onApplySuggestion: () => void
  onDismissSuggestion: () => void
}

export function CheckoutLocationField({
  addressInputRef,
  address,
  addressError,
  location,
  draftPoint,
  suggestion,
  suggestedPreview,
  resolvingSuggestion,
  locating,
  locationError,
  onAddressChange,
  onDetectLocation,
  onDraftPoint,
  onConfirmPoint,
  onCancelDraft,
  onClearLocation,
  onApplySuggestion,
  onDismissSuggestion,
}: CheckoutLocationFieldProps) {
  const [mapOpen, setMapOpen] = useState(false)

  const handleOpenMap = () => {
    // Opening the map must not pick a point, geocode, or modify the typed address.
    setMapOpen(true)
  }

  const handleCloseMap = () => {
    onCancelDraft()
    setMapOpen(false)
  }

  const handleConfirm = () => {
    onConfirmPoint(location ? { lat: location.lat, lng: location.lng } : DEFAULT_MAP_CENTER)
    setMapOpen(false)
  }

  const activePoint = draftPoint ?? (location ? { lat: location.lat, lng: location.lng } : DEFAULT_MAP_CENTER)
  const suggestionText = (suggestedPreview ?? suggestion?.address ?? '').trim()
  const hasDifferentSuggestion = Boolean(suggestion && suggestionText && suggestionText !== address.trim())

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="checkout-address" className="block text-xs font-bold text-[#253D4E]">
          Առաքման հասցե *
        </label>
        {!mapOpen && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleOpenMap}
              className="inline-flex items-center gap-1 rounded-[6px] border border-[#D1FAE5] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#F3FDF8]"
            >
              <Map className="h-3 w-3" />
              <span>{location ? 'Փոխել քարտեզում' : 'Նշել քարտեզում'}</span>
            </button>
            <button
              type="button"
              onClick={onDetectLocation}
              disabled={locating}
              className="inline-flex items-center gap-1 rounded-[6px] bg-[#DEF9EC] px-2.5 py-1 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#BCE3C9] disabled:opacity-60"
            >
              {locating ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <LocateFixed className="h-3 w-3" />
              )}
              <span>{locating ? 'Որոշվում է…' : 'GPS-ով'}</span>
            </button>
          </div>
        )}
      </div>

      <input
        ref={addressInputRef}
        id="checkout-address"
        name="address"
        type="text"
        autoComplete="street-address"
        required
        aria-invalid={Boolean(addressError)}
        aria-describedby={addressError ? 'checkout-address-error' : undefined}
        value={address}
        onChange={(e) => onAddressChange(e.target.value)}
        placeholder="Օրինակ՝ Աբովյան փող․ 12, բն․ 5"
        className="input-field"
      />
      {addressError && (
        <p id="checkout-address-error" role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
          {addressError}
        </p>
      )}

      {locationError && (
        <p
          role="alert"
          className="rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800"
        >
          {locationError}
        </p>
      )}

      {!mapOpen && location && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#BCE3C9] bg-[#F3FBF7] px-3 py-2 text-[11px]">
          <span className="inline-flex min-w-0 items-center gap-1.5 font-bold text-[#0E9F5A]">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate tabular-nums">
              Հաստատված կետ՝ {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
            </span>
          </span>
          <button
            type="button"
            onClick={onClearLocation}
            aria-label="Հեռացնել կետը"
            className="inline-flex shrink-0 items-center gap-1 rounded-[6px] px-2 py-0.5 font-bold text-[#47525A] transition-colors hover:bg-white hover:text-rose-600"
          >
            <Trash2 className="h-3 w-3" />
            <span>Հեռացնել կետը</span>
          </button>
        </div>
      )}

      {hasDifferentSuggestion && suggestion && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-[8px] border border-[#BCE3C9] bg-[#F3FBF7] px-3 py-2 text-[11px] text-[#253D4E]"
        >
          <span className="min-w-0 flex-1">
            Քարտեզի առաջարկած հասցե՝ <strong>{suggestionText}</strong>
          </span>
          <button
            type="button"
            onClick={onApplySuggestion}
            className="rounded-[6px] bg-[#0E9F5A] px-2.5 py-1 font-bold text-white transition-colors hover:bg-[#0B874B]"
          >
            Կիրառել
          </button>
          <button
            type="button"
            onClick={onDismissSuggestion}
            className="rounded-[6px] px-2 py-1 font-bold text-[#47525A] transition-colors hover:bg-white"
          >
            Թողնել իմը
          </button>
        </div>
      )}

      {mapOpen && (
        <div className="space-y-2 rounded-[10px] border border-[#BCE3C9] bg-[#F3FBF7] p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex min-w-0 items-center gap-1 rounded-[6px] px-2 py-0.5 text-[11px] font-bold ${
                draftPoint
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-[#DEF9EC] text-[#0E9F5A]'
              }`}
            >
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {draftPoint
                  ? 'Նոր կետ ընտրված է — հաստատեք'
                  : location
                    ? 'Կետը հաստատված է'
                    : 'Սեղմեք կամ քաշեք քարտեզը՝ կետ ընտրելու համար'}
              </span>
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onDetectLocation}
                disabled={locating}
                aria-label="Թարմացնել գտնվելու վայրը"
                title="Թարմացնել GPS-ով"
                className="rounded-[6px] p-1 text-[#0E9F5A] hover:bg-[#DEF9EC] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleCloseMap}
                aria-label="Փակել քարտեզը"
                title="Փակել քարտեզը"
                className="rounded-[6px] p-1 text-[#47525A] hover:bg-white hover:text-rose-500"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <InteractiveMapPicker
            lat={activePoint.lat}
            lng={activePoint.lng}
            locating={locating}
            isDraft={Boolean(draftPoint)}
            onPick={onDraftPoint}
            onDetectGps={onDetectLocation}
          />

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="truncate text-[10px] font-medium text-[#47525A]">
              {resolvingSuggestion ? (
                <span className="inline-flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Հասցեի որոշում…
                </span>
              ) : draftPoint ? (
                <span className="tabular-nums">
                  {draftPoint.lat.toFixed(5)}, {draftPoint.lng.toFixed(5)}
                </span>
              ) : location ? (
                <span className="tabular-nums">
                  {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                </span>
              ) : (
                'Ձեր մուտքագրած հասցեն չի փոխվի'
              )}
            </span>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-[#0E9F5A] px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#0B874B]"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Հաստատել կետը</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
