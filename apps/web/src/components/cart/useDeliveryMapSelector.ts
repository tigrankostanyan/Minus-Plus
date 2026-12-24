import { useEffect, useRef, useState } from 'react'
import {
  advanceDeliverySelectionSeq,
  clearDeliveryAddress,
  editDeliveryAddressSearch,
  getDeliverySelectionSeq,
  makeDeliveryQuoteKey,
  resolveEffectiveDeliveryQuote,
  setDeliveryAddressDetails,
  setDeliveryPoint,
  setDeliveryQuoteStatus,
  setDeliveryServerQuote,
  updateDeliveryPointAddress,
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
  const storeKey = makeDeliveryQuoteKey(storeCoords.lat, storeCoords.lng)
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
  const gpsAbortRef = useRef<AbortController | null>(null)
  const quoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const quoteAbortRef = useRef<AbortController | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  const cancelPendingAsync = () => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    if (reverseTimerRef.current) clearTimeout(reverseTimerRef.current)
    if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current)
    searchAbortRef.current?.abort()
    reverseAbortRef.current?.abort()
    gpsAbortRef.current?.abort()
    quoteAbortRef.current?.abort()
    searchAbortRef.current = null
    reverseAbortRef.current = null
    gpsAbortRef.current = null
    quoteAbortRef.current = null
    setSearching(false)
    setResolvingAddr(false)
    setLocating(false)
  }

  const activeQuote = resolveEffectiveDeliveryQuote({
    location: selection.location,
    serverQuote: selection.serverQuote,
    contact,
    subtotal,
  })

  const locLat = selection.location?.lat
  const locLng = selection.location?.lng
  const reqSeq = selection.selectionSeq
  const currentQuoteKey = selection.serverQuote?.key
  const currentQuoteStoreKey = selection.serverQuote?.storeKey

  useEffect(() => {
    if (locLat === undefined || locLng === undefined) return
    const key = makeDeliveryQuoteKey(locLat, locLng)
    if (currentQuoteKey === key && currentQuoteStoreKey === storeKey) return

    if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current)
    quoteAbortRef.current?.abort()
    setDeliveryQuoteStatus(reqSeq, true, null)

    quoteTimerRef.current = setTimeout(() => {
      const controller = new AbortController()
      quoteAbortRef.current = controller

      void fetchServerDeliveryQuote({
        lat: locLat,
        lng: locLng,
        subtotal,
        signal: controller.signal,
      }).then((res) => {
        if (controller.signal.aborted) return
        if (res.ok) {
          setDeliveryServerQuote(reqSeq, {
            key,
            storeKey: makeDeliveryQuoteKey(res.quote.storeLat, res.quote.storeLng),
            distanceKm: res.quote.distanceKm,
            feePerKm: res.quote.feePerKm,
            rawDeliveryFee: res.quote.rawDeliveryFee,
            deliveryFee: res.quote.deliveryFee,
            isFree: res.quote.isFree,
            freeDeliveryThreshold: res.quote.freeDeliveryThreshold,
            freeDeliveryMaxKm: res.quote.freeDeliveryMaxKm,
            maxDeliveryDistanceKm: res.quote.maxDeliveryDistanceKm,
            source: res.quote.source,
          })
        } else if (res.error) {
          setDeliveryQuoteStatus(reqSeq, false, res.error)
        }
      })
    }, 120)

    return () => {
      if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current)
      quoteAbortRef.current?.abort()
    }
  }, [locLat, locLng, reqSeq, currentQuoteKey, currentQuoteStoreKey, storeKey, subtotal])

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      cancelPendingAsync()
    }
  }, [])

  const handleAddressInput = (value: string) => {
    cancelPendingAsync()
    editDeliveryAddressSearch(value)
    setGpsError(null)

    if (value.trim().length < 3) {
      setSuggestions([])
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
    }, 320)
  }

  const handleSelectSuggestion = (item: AddressSearchResult) => {
    cancelPendingAsync()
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
    cancelPendingAsync()
    setDropdownOpen(false)
    setSuggestions([])
    setGpsError(null)
    const seq = setDeliveryPoint({ lat, lng, mapsUrl: buildGoogleMapsUrl(lat, lng) })
    reverseTimerRef.current = setTimeout(() => {
      const controller = new AbortController()
      reverseAbortRef.current = controller
      setResolvingAddr(true)
      void reverseGeocode(lat, lng, controller.signal).then((resolved) => {
        if (controller.signal.aborted) return
        setResolvingAddr(false)
        if (resolved) {
          updateDeliveryPointAddress(seq, { lat, lng }, resolved)
        }
      })
    }, 380)
  }

  const handleDetectGps = async () => {
    cancelPendingAsync()
    const gpsSeq = advanceDeliverySelectionSeq()
    const controller = new AbortController()
    gpsAbortRef.current = controller
    setLocating(true)
    setGpsError(null)
    setDropdownOpen(false)
    const res = await requestCurrentLocation(controller.signal)
    if (controller.signal.aborted || gpsSeq !== getDeliverySelectionSeq()) return
    setLocating(false)
    if (!res.ok) {
      setGpsError(res.error)
      return
    }
    setMapExpanded(true)
    setDeliveryPoint(res.location, res.location.resolvedAddress ?? selection.address)
    if (typeof res.location.accuracy === 'number' && res.location.accuracy > 1500) {
      setGpsError('Սարքը որոշեց մոտավոր տեղադրություն — խնդրում ենք ստուգել և ճշգրտել կետը քարտեզի վրա։')
    }
  }

  const handleClearAddress = () => {
    cancelPendingAsync()
    clearDeliveryAddress()
    setSuggestions([])
    setDropdownOpen(false)
    setGpsError(null)
  }

  const handleAddressDetailsChange = (value: string) => {
    setDeliveryAddressDetails(value)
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
    handleAddressDetailsChange,
  }
}
