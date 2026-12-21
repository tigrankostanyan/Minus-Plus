import { useSyncExternalStore } from 'react'
import type { OrderLocation } from '~/types/shop'
import { requestCurrentLocation } from '~/utils/geolocation'

const STORAGE_KEY = 'pm_device_location_v1'
const MAX_AGE_MS = 30 * 60_000

export type DeviceLocationStatus = 'idle' | 'locating' | 'granted' | 'denied' | 'error'

export interface DeviceLocationState {
  status: DeviceLocationStatus
  location: OrderLocation | null
  shortLabel: string | null
  error: string | null
  manualOverride: boolean
}

function extractShortLabel(resolvedAddress?: string): string | null {
  if (!resolvedAddress) return null
  const firstPart = resolvedAddress.split(',')[0]?.trim()
  return firstPart || null
}

let state: DeviceLocationState = {
  status: 'idle',
  location: null,
  shortLabel: null,
  error: null,
  manualOverride: false,
}

const listeners = new Set<() => void>()
let initialized = false
let activeController: AbortController | null = null

function emit() {
  for (const listener of listeners) {
    listener()
  }
}

function setState(patch: Partial<DeviceLocationState>) {
  state = { ...state, ...patch }
  emit()
}

function readCachedLocation(): OrderLocation | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { location?: OrderLocation; savedAt?: number }
    if (!parsed?.location || typeof parsed.savedAt !== 'number') return null
    if (Date.now() - parsed.savedAt > MAX_AGE_MS) return null
    return parsed.location
  } catch {
    return null
  }
}

function writeCachedLocation(location: OrderLocation) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ location, savedAt: Date.now() }),
    )
  } catch {
    // ignore storage quota errors
  }
}

export async function detectDeviceLocation(options?: { userInitiated?: boolean }) {
  if (typeof window === 'undefined') return
  activeController?.abort()
  const controller = new AbortController()
  activeController = controller

  setState({
    status: 'locating',
    error: null,
    ...(options?.userInitiated ? { manualOverride: false } : {}),
  })

  const result = await requestCurrentLocation(controller.signal)
  if (controller.signal.aborted) return

  if (result.ok) {
    writeCachedLocation(result.location)
    const shortLabel =
      extractShortLabel(result.location.resolvedAddress) ||
      `${result.location.lat.toFixed(3)}, ${result.location.lng.toFixed(3)}`
    setState({
      status: 'granted',
      location: result.location,
      shortLabel,
      error: null,
    })
  } else {
    const isDenied =
      result.error.includes('մերժված') ||
      result.error.includes('Թույլատրեք') ||
      result.error.includes('անջատված')
    setState({
      status: isDenied ? 'denied' : 'error',
      error: result.error,
    })
  }
}

export function markManualLocationOverride() {
  setState({ manualOverride: true })
}

export function initDeviceLocation() {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  const cached = readCachedLocation()
  if (cached) {
    setState({
      status: 'granted',
      location: cached,
      shortLabel: extractShortLabel(cached.resolvedAddress),
      error: null,
    })
  }

  if (navigator.permissions?.query) {
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((perm) => {
        perm.onchange = () => {
          if (perm.state === 'granted') {
            void detectDeviceLocation()
          } else if (perm.state === 'denied') {
            setState({
              status: 'denied',
              error: 'Գտնվելու վայրի հասանելիությունը մերժված է բրաուզերում։',
            })
          }
        }
        if (perm.state === 'denied') {
          setState({
            status: 'denied',
            error: 'Գտնվելու վայրի հասանելիությունը մերժված է բրաուզերում։',
          })
        } else {
          void detectDeviceLocation()
        }
      })
      .catch(() => {
        void detectDeviceLocation()
      })
  } else {
    void detectDeviceLocation()
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot() {
  return state
}

export function useDeviceLocation() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
