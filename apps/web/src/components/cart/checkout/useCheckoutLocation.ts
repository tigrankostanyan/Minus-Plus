import { useEffect, useReducer, useRef } from 'react'
import { useDeviceLocation } from '~/store/deviceLocationStore'
import {
  buildGoogleMapsUrl,
  requestCurrentLocation,
  reverseGeocode,
} from '~/utils/geolocation'
import {
  checkoutLocationReducer,
  createInitialCheckoutLocationState,
  type AddressSuggestion,
  type MapPoint,
} from './locationReducer'

export {
  checkoutLocationReducer,
  createInitialCheckoutLocationState,
  type AddressSuggestion,
  type MapPoint,
}

interface UseCheckoutLocationParams {
  onClearGlobalError: () => void
}

export function useCheckoutLocation({
  onClearGlobalError,
}: UseCheckoutLocationParams) {
  const deviceLoc = useDeviceLocation()
  const [initialAddress] = useReducer(
    (v: string) => v,
    deviceLoc.manualAddress || deviceLoc.location?.resolvedAddress || '',
  )
  const [state, dispatch] = useReducer(
    checkoutLocationReducer,
    deviceLoc.location,
    createInitialCheckoutLocationState,
  )

  const requestSeqRef = useRef(0)
  const locationAbortRef = useRef<AbortController | null>(null)
  const pickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelPending = () => {
    requestSeqRef.current += 1
    locationAbortRef.current?.abort()
    locationAbortRef.current = null
    if (pickTimerRef.current) {
      clearTimeout(pickTimerRef.current)
      pickTimerRef.current = null
    }
    return requestSeqRef.current
  }

  useEffect(() => {
    return () => {
      cancelPending()
    }
  }, [])

  const scheduleReverseGeocode = (lat: number, lng: number, seq: number, immediate: boolean) => {
    const run = async () => {
      if (seq !== requestSeqRef.current) return
      const controller = new AbortController()
      locationAbortRef.current = controller
      dispatch({ type: 'DRAFT_RESOLVING', seq })
      const resolved = await reverseGeocode(lat, lng, controller.signal)
      if (controller.signal.aborted || seq !== requestSeqRef.current) return
      if (resolved) {
        dispatch({ type: 'SUGGESTION_RESOLVED', lat, lng, address: resolved, seq })
      } else {
        dispatch({ type: 'SUGGESTION_FAILED', seq })
      }
    }

    if (immediate) {
      void run()
    } else {
      pickTimerRef.current = setTimeout(() => void run(), 450)
    }
  }

  const handleDetectLocation = async () => {
    const seq = cancelPending()
    const controller = new AbortController()
    locationAbortRef.current = controller

    dispatch({ type: 'START_GPS', seq })
    onClearGlobalError()

    const result = await requestCurrentLocation(controller.signal)
    if (controller.signal.aborted || seq !== requestSeqRef.current) return

    if (result.ok) {
      dispatch({ type: 'GPS_SUCCESS', location: result.location, seq })
    } else {
      dispatch({ type: 'GPS_ERROR', error: result.error, seq })
    }
  }

  const handleDraftPoint = (lat: number, lng: number) => {
    const seq = cancelPending()
    onClearGlobalError()
    dispatch({ type: 'START_DRAFT', point: { lat, lng }, seq })
    scheduleReverseGeocode(lat, lng, seq, false)
  }

  const handleConfirmPoint = (fallbackCenter?: MapPoint) => {
    const target = state.draftPoint ?? fallbackCenter ?? state.location
    if (!target) return
    const lat = target.lat
    const lng = target.lng
    const matchingSuggestion =
      state.suggestion && state.suggestion.lat === lat && state.suggestion.lng === lng
        ? state.suggestion.address
        : state.location && state.location.lat === lat && state.location.lng === lng
          ? state.location.resolvedAddress
          : undefined

    const seq = cancelPending()
    onClearGlobalError()
    dispatch({
      type: 'CONFIRM_POINT',
      location: {
        lat,
        lng,
        mapsUrl: buildGoogleMapsUrl(lat, lng),
        ...(matchingSuggestion ? { resolvedAddress: matchingSuggestion } : {}),
      },
      seq,
    })

    if (!matchingSuggestion) {
      scheduleReverseGeocode(lat, lng, seq, true)
    }
  }

  const handleCancelDraft = () => {
    const seq = cancelPending()
    dispatch({ type: 'CANCEL_DRAFT', seq })
  }

  const handleClearLocation = () => {
    const seq = cancelPending()
    dispatch({ type: 'CLEAR_LOCATION', seq })
  }

  const handleDismissSuggestion = () => {
    dispatch({ type: 'DISMISS_SUGGESTION' })
  }

  return {
    initialAddress,
    location: state.location,
    draftPoint: state.draftPoint,
    suggestion: state.suggestion,
    resolvingSuggestion: state.resolvingSuggestion,
    locating: state.locating,
    locationError: state.locationError,
    handleDetectLocation,
    handleDraftPoint,
    handleConfirmPoint,
    handleCancelDraft,
    handleClearLocation,
    handleDismissSuggestion,
  }
}
