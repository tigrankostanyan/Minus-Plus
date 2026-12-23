import { useEffect, useRef, useState } from 'react'
import { useDeviceLocation } from '~/store/deviceLocationStore'
import type { OrderLocation } from '~/types/shop'
import {
  buildGoogleMapsUrl,
  requestCurrentLocation,
  reverseGeocode,
} from '~/utils/geolocation'

interface UseCheckoutLocationParams {
  onResolvedAddress: (resolvedAddress: string) => void
  onClearGlobalError: () => void
}

export function useCheckoutLocation({
  onResolvedAddress,
  onClearGlobalError,
}: UseCheckoutLocationParams) {
  const deviceLoc = useDeviceLocation()
  const [initialAddress] = useState(
    () => deviceLoc.manualAddress || deviceLoc.location?.resolvedAddress || '',
  )
  const [location, setLocation] = useState<OrderLocation | null>(() => deviceLoc.location)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const locationAbortRef = useRef<AbortController | null>(null)
  const pickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      locationAbortRef.current?.abort()
      if (pickTimerRef.current) clearTimeout(pickTimerRef.current)
    }
  }, [])

  const handleDetectLocation = async () => {
    locationAbortRef.current?.abort()
    if (pickTimerRef.current) clearTimeout(pickTimerRef.current)
    const controller = new AbortController()
    locationAbortRef.current = controller

    setLocating(true)
    setLocationError(null)
    onClearGlobalError()

    try {
      const result = await requestCurrentLocation(controller.signal)
      if (controller.signal.aborted) return

      if (result.ok) {
        setLocation(result.location)
        if (result.location.resolvedAddress) {
          onResolvedAddress(result.location.resolvedAddress)
        }
      } else {
        setLocationError(result.error)
      }
    } finally {
      if (!controller.signal.aborted) {
        setLocating(false)
      }
    }
  }

  const handlePickLocation = (lat: number, lng: number) => {
    locationAbortRef.current?.abort()
    if (pickTimerRef.current) clearTimeout(pickTimerRef.current)
    setLocationError(null)
    onClearGlobalError()

    const nextLoc: OrderLocation = {
      lat,
      lng,
      mapsUrl: buildGoogleMapsUrl(lat, lng),
    }
    setLocation(nextLoc)

    pickTimerRef.current = setTimeout(async () => {
      const controller = new AbortController()
      locationAbortRef.current = controller
      const resolved = await reverseGeocode(lat, lng, controller.signal)
      if (controller.signal.aborted || !resolved) return
      setLocation((prev) =>
        prev && prev.lat === lat && prev.lng === lng
          ? { ...prev, resolvedAddress: resolved }
          : prev,
      )
      onResolvedAddress(resolved)
    }, 450)
  }

  const handleClearLocation = () => {
    locationAbortRef.current?.abort()
    if (pickTimerRef.current) clearTimeout(pickTimerRef.current)
    setLocation(null)
    setLocationError(null)
    setLocating(false)
  }

  return {
    initialAddress,
    location,
    locating,
    locationError,
    handleDetectLocation,
    handlePickLocation,
    handleClearLocation,
  }
}
