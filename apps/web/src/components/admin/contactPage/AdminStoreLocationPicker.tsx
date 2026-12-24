import { useEffect, useRef, useState } from 'react'
import { Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react'
import { InteractiveMapPicker } from '~/components/cart/checkout/InteractiveMapPicker'
import { searchAddresses, type AddressSearchResult } from '~/utils/deliveryDistance'
import { requestCurrentLocation, reverseGeocode } from '~/utils/geolocation'

interface AdminStoreLocationPickerProps {
  address: string
  onAddressChange: (value: string) => void
  storeLat: number
  storeLng: number
  onStoreLocationChange: (lat: number, lng: number, resolvedAddress?: string) => void
}

export function AdminStoreLocationPicker({
  address,
  onAddressChange,
  storeLat,
  storeLng,
  onStoreLocationChange,
}: AdminStoreLocationPickerProps) {
  const [suggestions, setSuggestions] = useState<AddressSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [locating, setLocating] = useState(false)
  const [resolvingAddr, setResolvingAddr] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)

  const wrapperRef = useRef<HTMLDivElement>(null)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchAbortRef = useRef<AbortController | null>(null)
  const reverseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reverseAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
      if (reverseTimerRef.current) clearTimeout(reverseTimerRef.current)
      searchAbortRef.current?.abort()
      reverseAbortRef.current?.abort()
    }
  }, [])

  const handleAddressInput = (value: string) => {
    onAddressChange(value)
    setGpsError(null)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    searchAbortRef.current?.abort()

    if (value.trim().length < 3) {
      setSuggestions([])
      setSearching(false)
      setDropdownOpen(false)
      return
    }

    setDropdownOpen(true)
    setSearching(true)
    searchTimerRef.current = setTimeout(() => {
      const controller = new AbortController()
      searchAbortRef.current = controller
      void searchAddresses(value, controller.signal).then((items) => {
        if (controller.signal.aborted) return
        setSuggestions(items)
        setSearching(false)
      })
    }, 350)
  }

  const handleSelectSuggestion = (item: AddressSearchResult) => {
    setDropdownOpen(false)
    setSuggestions([])
    setGpsError(null)
    onStoreLocationChange(item.lat, item.lng, item.label)
  }

  const handleMapPick = (lat: number, lng: number) => {
    setGpsError(null)
    onStoreLocationChange(lat, lng)
    if (reverseTimerRef.current) clearTimeout(reverseTimerRef.current)
    reverseAbortRef.current?.abort()
    reverseTimerRef.current = setTimeout(() => {
      const controller = new AbortController()
      reverseAbortRef.current = controller
      setResolvingAddr(true)
      void reverseGeocode(lat, lng, controller.signal).then((resolved) => {
        if (controller.signal.aborted) return
        setResolvingAddr(false)
        if (resolved) {
          onStoreLocationChange(lat, lng, resolved)
        }
      })
    }, 450)
  }

  const handleDetectGps = async () => {
    if (locating) return
    setLocating(true)
    setGpsError(null)
    setDropdownOpen(false)
    const res = await requestCurrentLocation()
    setLocating(false)
    if (!res.ok) {
      setGpsError(res.error)
      return
    }
    onStoreLocationChange(res.location.lat, res.location.lng, res.location.resolvedAddress)
  }

  return (
    <div ref={wrapperRef} className="space-y-2.5 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="admin-store-address" className="text-xs font-semibold text-[#374151]">
          Խանութի հասցե (քարտեզով) *
        </label>
        <div className="flex items-center gap-1.5">
          <span className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#64748B]">
            {storeLat.toFixed(5)}, {storeLng.toFixed(5)}
          </span>
          <button
            type="button"
            onClick={() => void handleDetectGps()}
            disabled={locating}
            className="inline-flex items-center gap-1 rounded-md bg-[#E7FCF2] px-2.5 py-1 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#D1FAE5] disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <LocateFixed className="h-3 w-3" />
            )}
            <span>GPS-ով</span>
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
        <input
          id="admin-store-address"
          type="text"
          required
          autoComplete="off"
          value={address}
          onChange={(e) => handleAddressInput(e.target.value)}
          onFocus={() => suggestions.length > 0 && setDropdownOpen(true)}
          placeholder="Որոնեք խանութի հասցեն կամ նշեք քարտեզի վրա…"
          className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-8 text-sm outline-none focus:border-[#10B468]"
        />
        {(address || searching || resolvingAddr) && (
          <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center">
            {searching || resolvingAddr ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0E9F5A]" />
            ) : (
              <button
                type="button"
                aria-label="Մաքրել հասցեն"
                onClick={() => {
                  onAddressChange('')
                  setSuggestions([])
                  setDropdownOpen(false)
                }}
                className="rounded p-0.5 text-[#64748B] hover:text-rose-500"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {dropdownOpen && (suggestions.length > 0 || searching) && (
          <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-lg border border-[#DCE6E1] bg-white shadow-lg">
            {suggestions.map((item, idx) => (
              <button
                key={`${item.lat}-${item.lng}-${idx}`}
                type="button"
                onClick={() => handleSelectSuggestion(item)}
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

      {gpsError && (
        <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
          {gpsError}
        </p>
      )}

      <InteractiveMapPicker
        lat={storeLat}
        lng={storeLng}
        locating={locating}
        heightClassName="h-[220px]"
        pinLabel="Սեղմեք կամ տեղաշարժեք՝ խանութի հասցեն նշելու համար"
        onPick={handleMapPick}
        onDetectGps={() => void handleDetectGps()}
      />

      <p className="text-[11px] text-[#6B7280]">
        Այս նշված կետը միաժամանակ օգտագործվում է «Կոնտակտներ» էջի քարտեզում և առաքման կիլոմետրի հաշվարկի համար։
      </p>
    </div>
  )
}
