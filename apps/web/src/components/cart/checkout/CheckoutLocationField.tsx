import { useState, type RefObject } from 'react'
import { Loader2, LocateFixed, Map, MapPin, RefreshCw, X } from 'lucide-react'
import type { OrderLocation } from '~/types/shop'
import { DEFAULT_MAP_CENTER, InteractiveMapPicker } from './InteractiveMapPicker'

interface CheckoutLocationFieldProps {
  addressInputRef: RefObject<HTMLInputElement | null>
  address: string
  addressError?: string
  location: OrderLocation | null
  locating: boolean
  locationError: string | null
  onAddressChange: (value: string) => void
  onDetectLocation: () => void
  onPickLocation: (lat: number, lng: number) => void
  onClearLocation: () => void
}

export function CheckoutLocationField({
  addressInputRef,
  address,
  addressError,
  location,
  locating,
  locationError,
  onAddressChange,
  onDetectLocation,
  onPickLocation,
  onClearLocation,
}: CheckoutLocationFieldProps) {
  const [mapOpen, setMapOpen] = useState(false)
  const isMapVisible = Boolean(location || mapOpen)

  const handleOpenMap = () => {
    setMapOpen(true)
    if (!location) {
      onPickLocation(DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng)
    }
  }

  const handleCloseMap = () => {
    setMapOpen(false)
    onClearLocation()
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="checkout-address" className="block text-xs font-bold text-[#253D4E]">
          Առաքման հասցե *
        </label>
        {!isMapVisible && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleOpenMap}
              className="inline-flex items-center gap-1 rounded-[6px] border border-[#D1FAE5] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#F3FDF8]"
            >
              <Map className="h-3 w-3" />
              <span>Նշել քարտեզում</span>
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
              <span>{locating ? 'Որոշվում է...' : 'GPS-ով'}</span>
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
        placeholder="Օրինակ՝ Ք. Արթիկ, Աբովյան փող. 12, բն. 5"
        className="input-field"
      />
      {addressError && (
        <p id="checkout-address-error" role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
          {addressError}
        </p>
      )}

      {locationError && (
        <p className="rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
          {locationError}
        </p>
      )}

      {isMapVisible && (
        <div className="space-y-2 rounded-[10px] border border-[#BCE3C9] bg-[#F3FBF7] p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#DEF9EC] px-2 py-0.5 text-[11px] font-bold text-[#0E9F5A]">
              <MapPin className="h-3 w-3 shrink-0" />
              <span>Կետը նշված է քարտեզում</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onDetectLocation}
                disabled={locating}
                aria-label="Թարմացնել գտնվելու վայրը"
                title="Թարմացնել GPS-ով"
                className="rounded-[6px] p-1 text-[#0E9F5A] hover:bg-[#DEF9EC]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleCloseMap}
                aria-label="Հեռացնել գտնվելու վայրը"
                className="rounded-[6px] p-1 text-[#47525A] hover:bg-white hover:text-rose-500"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <InteractiveMapPicker
            lat={location?.lat ?? DEFAULT_MAP_CENTER.lat}
            lng={location?.lng ?? DEFAULT_MAP_CENTER.lng}
            locating={locating}
            onPick={onPickLocation}
            onDetectGps={onDetectLocation}
          />
        </div>
      )}
    </div>
  )
}
