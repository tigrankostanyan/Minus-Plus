import { useEffect, useRef, useState } from 'react'
import {
  makeDeliveryQuoteKey,
  resolveEffectiveDeliveryQuote,
  setDeliveryAddress,
  setDeliveryPoint,
  setDeliveryQuoteStatus,
  setDeliveryServerQuote,
  useDeliverySelection,
} from '~/store/deliveryLocationStore'
import type { StoreContact } from '~/types/shop'
import {
  fetchServerDeliveryQuote,
  getStoreCoords,
  searchAddresses,
  type AddressSearchResult,
} from '~/utils/deliveryDistance'
import { buildGoogleMapsUrl, requestCurrentLocation, reverseGeocode } from '~/utils/geolocation'

export function useDeliveryMapSelector(params: {
  contact: StoreContact | null
  subtotal: number
  defaultMapExpanded: boolean
}) {
  const { contact, subtotal, defaultMapExpanded } = params
  const selection = useDeliverySelection()
  const storeCoords = getStoreCoords(contact)
  const [mapExpanded, setMapExpanded] = useState(defaultMapExpanded)
  const [suggestions, setSuggestions] = useState<AddressSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [locating, setLocating] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [resolvingAddr, setResolvingAddr] = useState(false)

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchAbortRef = useRef<AbortController | null>(null)
  const reverseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reverseAbortRef = useRef<AbortController | null>(null)
  const quoteAbortRef = useRef<AbortController | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  const activeQuote = resolveEffectiveDeliveryQuote({
    location: selection.location,
    serverQuote: selection.serverQuote,
    contact,
    subtotal,
  })

  const locLat = selection.location?.lat
  const locLng = selection.location?.lng
  useEffect(() => {
    if (locLat === undefined || locLng === undefined) return
    const key = makeDeliveryQuoteKey(locLat, locLng)
    if (selection.serverQuote?.key === key) return

    const timer = setTimeout(() => {
      quoteAbortRef.current?.abort()
      const controller = new AbortController()
      quoteAbortRef.current = controller
      setDeliveryQuoteStatus(true, null)

      void fetchServerDeliveryQuote({
        lat: locLat,
        lng: locLng,
        subtotal,
        signal: controller.signal,
      }).then((res) => {
        if (controller.signal.aborted) return
        if (res.ok) {
          setDeliveryServerQuote({
            key,
            distanceKm: res.quote.distanceKm,
            feePerKm: res.quote.feePerKm,
            rawDeliveryFee: res.quote.rawDeliveryFee,
            source: res.quote.source,
          })
        } else if (res.error) {
          setDeliveryQuoteStatus(false, res.error)
        }
      })
    }, 280)

    return () => clearTimeout(timer)
  }, [locLat, locLng, selection.serverQuote?.key, subtotal])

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
      quoteAbortRef.current?.abort()
    }
  }, [])

  const handleAddressInput = (value: string) => {
    setDeliveryAddress(value)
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
    setMapExpanded(true)
    setDeliveryPoint(
      {
        lat: item.lat,
        lng: item.lng,
        mapsUrl: buildGoogleMapsUrl(item.lat, item.lng),
        resolvedAddress: item.label,
      },
      item.label,
    )
  }

  const handleMapPick = (lat: number, lng: number) => {
    setGpsError(null)
    setDeliveryPoint({ lat, lng, mapsUrl: buildGoogleMapsUrl(lat, lng) })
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
          setDeliveryPoint(
            { lat, lng, mapsUrl: buildGoogleMapsUrl(lat, lng), resolvedAddress: resolved },
            resolved,
          )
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
    setMapExpanded(true)
    setDeliveryPoint(res.location, res.location.resolvedAddress ?? selection.address)
  }

  const handleClearAddress = () => {
    setDeliveryAddress('')
    setSuggestions([])
    setDropdownOpen(false)
  }

  return {
    selection,
    storeCoords,
    activeQuote,
    mapExpanded,
    setMapExpanded,
    suggestions,
    searching,
    dropdownOpen,
    setDropdownOpen,
    locating,
    gpsError,
    resolvingAddr,
    wrapperRef,
    handleAddressInput,
    handleSelectSuggestion,
    handleMapPick,
    handleDetectGps,
    handleClearAddress,
  }
}
