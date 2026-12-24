import type { RefObject } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  X,
} from 'lucide-react'
import type { StoreContact } from '~/types/shop'
import { formatDram } from '~/utils/format'
import { InteractiveMapPicker } from './checkout/InteractiveMapPicker'
import { useDeliveryMapSelector } from './useDeliveryMapSelector'

interface DeliveryMapSelectorProps {
  contact: StoreContact | null
  subtotal: number
  compact?: boolean
  defaultMapExpanded?: boolean
  addressInputRef?: RefObject<HTMLInputElement | null>
  addressError?: string
}

export function DeliveryMapSelector({
  contact,
  subtotal,
  compact = false,
  defaultMapExpanded = true,
  addressInputRef,
  addressError,
}: DeliveryMapSelectorProps) {
  const vm = useDeliveryMapSelector({ contact, subtotal, defaultMapExpanded })
  const { selection, activeQuote, storeCoords } = vm
  const mapCenter = selection.location
    ? { lat: selection.location.lat, lng: selection.location.lng }
    : storeCoords
  const isWaitingForQuote =
    Boolean(selection.location) && !selection.quoteError && (selection.quoting || !activeQuote)
  const hasUnconfirmedTypedAddress = !selection.location && selection.address.trim().length > 0

  return (
    <div ref={vm.wrapperRef} className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={compact ? 'cart-delivery-address' : 'checkout-address'}
          className="text-xs font-bold text-[#253D4E]"
        >
          Առաքման վայր (քարտեզով) *
        </label>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void vm.handleDetectGps()}
            disabled={vm.locating}
            className="inline-flex min-h-9 items-center gap-1 rounded-[6px] bg-[#DEF9EC] px-2.5 py-1 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#BCE3C9] disabled:opacity-60"
          >
            {vm.locating ? <Loader2 className="h-3 w-3 animate-spin" /> : <LocateFixed className="h-3 w-3" />}
            <span>GPS</span>
          </button>
          <button
            type="button"
            onClick={() => vm.setMapExpanded((v) => !v)}
            className="inline-flex min-h-9 items-center gap-0.5 rounded-[6px] border border-[#DCE6E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#47525A] transition-colors hover:border-[#10B468] hover:text-[#0E9F5A]"
          >
            <span>{vm.mapExpanded ? 'Թաքցնել' : 'Քարտեզ'}</span>
            {vm.mapExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
        <input
          ref={addressInputRef}
          id={compact ? 'cart-delivery-address' : 'checkout-address'}
          name="address"
          type="text"
          autoComplete="off"
          value={selection.address}
          onChange={(e) => vm.handleAddressInput(e.target.value)}
          onFocus={() => vm.suggestions.length > 0 && vm.setDropdownOpen(true)}
          placeholder="Որոնեք հասցեն կամ նշեք քարտեզին…"
          aria-invalid={Boolean(addressError)}
          className="input-field py-2.5 pl-9 pr-8 text-xs"
        />
        {(selection.address || vm.searching) && (
          <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center">
            {vm.searching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0E9F5A]" />
            ) : (
              <button
                type="button"
                aria-label="Մաքրել հասցեն"
                onClick={vm.handleClearAddress}
                className="rounded p-0.5 text-[#64748B] hover:text-rose-500"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {vm.dropdownOpen && (vm.suggestions.length > 0 || vm.searching) && (
          <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-[8px] border border-[#DCE6E1] bg-white shadow-lg">
            {vm.suggestions.map((item, idx) => (
              <button
                key={`${item.lat}-${item.lng}-${idx}`}
                type="button"
                onClick={() => vm.handleSelectSuggestion(item)}
                className="flex w-full items-start gap-2 border-b border-[#F1F5F9] px-3 py-2 text-left text-xs transition-colors last:border-b-0 hover:bg-[#F3FBF7]"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B468]" />
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[#1E293B]">{item.label}</div>
                  {item.subtitle && (
                    <div className="truncate text-[10.5px] text-[#64748B]">{item.subtitle}</div>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <label
          htmlFor={compact ? 'cart-delivery-details' : 'checkout-address-details'}
          className="mb-1 block text-[11px] font-semibold text-[#47525A]"
        >
          Շենք, մուտք, հարկ, բնակարան (ոչ պարտադիր)
        </label>
        <input
          id={compact ? 'cart-delivery-details' : 'checkout-address-details'}
          name="address_details"
          type="text"
          maxLength={200}
          value={selection.addressDetails}
          onChange={(e) => vm.handleAddressDetailsChange(e.target.value)}
          placeholder="Օր․՝ շենք 12, մուտք 2, բն․ 15"
          className="input-field py-2 text-xs"
        />
      </div>

      {addressError && (
        <p role="alert" className="text-[11px] font-semibold text-rose-600">{addressError}</p>
      )}
      {vm.gpsError && (
        <p role="alert" className="rounded-[8px] border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
          {vm.gpsError}
        </p>
      )}

      {vm.mapExpanded && (
        <InteractiveMapPicker
          lat={mapCenter.lat}
          lng={mapCenter.lng}
          storePoint={storeCoords}
          locating={vm.locating}
          isDraft={!selection.location}
          heightClassName={compact ? 'h-[184px]' : 'h-[184px] sm:h-[215px]'}
          onPick={vm.handleMapPick}
          onDetectGps={() => void vm.handleDetectGps()}
        />
      )}

      {selection.quoteError ? (
        <div role="alert" className="flex items-start gap-1.5 rounded-[8px] border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{selection.quoteError}</span>
        </div>
      ) : isWaitingForQuote ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-[8px] border border-[#BCE3C9] bg-[#F3FBF7] px-2.5 py-2 text-[11px] font-semibold text-[#0E9F5A]"
        >
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          <span>Հաշվում ենք երթուղին…</span>
        </div>
      ) : activeQuote ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[#BCE3C9] bg-[#F3FBF7] px-2.5 py-2 text-[11px]">
            <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[#253D4E]">
              {vm.resolvingAddr ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#0E9F5A]" />
              ) : (
                <Navigation className="h-3.5 w-3.5 shrink-0 text-[#0E9F5A]" />
              )}
              <span className="truncate">
                <strong>{activeQuote.distanceKm} կմ</strong>
                {activeQuote.source === 'estimate' ? ' (մոտավոր)' : ''} ·{' '}
                {formatDram(activeQuote.feePerKm)}/կմ
              </span>
            </span>
            <span className="shrink-0 whitespace-nowrap font-bold text-[#0E9F5A]">
              {activeQuote.isFree ? (
                <span className="inline-flex items-center gap-1">
                  {activeQuote.rawDeliveryFee > 0 && (
                    <span className="text-[10px] font-medium text-[#64748B] line-through">
                      {formatDram(activeQuote.rawDeliveryFee)}
                    </span>
                  )}
                  <span>Անվճար</span>
                </span>
              ) : (
                formatDram(activeQuote.deliveryFee)
              )}
            </span>
          </div>
          {activeQuote.source === 'estimate' && (
            <p className="flex items-start gap-1.5 rounded-[8px] border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10.5px] font-medium text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Երթուղու ծառայությունը ժամանակավորապես անհասանելի է — կիրառված է մոտավոր հաշվարկ
                (ուղիղ հեռավորություն × 1.25)։
              </span>
            </p>
          )}
        </div>
      ) : hasUnconfirmedTypedAddress ? (
        <p className="rounded-[8px] border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-800">
          Ընտրեք հասցեն ցանկից կամ նշեք կետը քարտեզի վրա՝ առաքման արժեքը հաշվարկելու համար։
        </p>
      ) : (
        <p className="rounded-[8px] border border-dashed border-[#DCE6E1] bg-[#F8FAF9] px-2.5 py-2 text-[11px] text-[#64748B]">
          Նշեք առաքման վայրը քարտեզի վրա կամ փնտրեք հասցեն՝ ճշգրիտ առաքման արժեքը հաշվարկելու համար։
        </p>
      )}
    </div>
  )
}
