import { useEffect, useRef, useState } from 'react'
import { useDeviceLocation } from '~/store/deviceLocationStore'
import type { OrderLocation } from '~/types/shop'
import { requestCurrentLocation } from '~/utils/geolocation'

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

  useEffect(() => {
    return () => {
      locationAbortRef.current?.abort()
    }
  }, [])

  const handleDetectLocation = async () => {
    locationAbortRef.current?.abort()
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

  const handleClearLocation = () => {
    locationAbortRef.current?.abort()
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
    handleClearLocation,
  }
}
