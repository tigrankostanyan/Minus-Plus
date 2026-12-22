import { useSyncExternalStore } from 'react'
import type { OrderLocation } from '~/types/shop'
import { requestCurrentLocation } from '~/utils/geolocation'

const STORAGE_KEY = 'pm_device_location_v1'
const MANUAL_ADDRESS_STORAGE_KEY = 'pm_manual_address_v1'
const MAX_AGE_MS = 30 * 60_000

export type DeviceLocationStatus = 'idle' | 'locating' | 'granted' | 'denied' | 'error'

export interface DeviceLocationState {
  status: DeviceLocationStatus
  location: OrderLocation | null
  manualAddress: string | null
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
  manualAddress: null,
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

function readManualAddress(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(MANUAL_ADDRESS_STORAGE_KEY)
    const trimmed = raw?.trim() || ''
    return trimmed.length >= 2 ? trimmed : null
  } catch {
    return null
  }
}

function writeManualAddress(address: string | null) {
  if (typeof window === 'undefined') return
  try {
    if (!address) {
      window.localStorage.removeItem(MANUAL_ADDRESS_STORAGE_KEY)
    } else {
      window.localStorage.setItem(MANUAL_ADDRESS_STORAGE_KEY, address)
    }
  } catch {
    // ignore storage quota errors
  }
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
    writeManualAddress(null)
    writeCachedLocation(result.location)
    const shortLabel =
      extractShortLabel(result.location.resolvedAddress) ||
      `${result.location.lat.toFixed(3)}, ${result.location.lng.toFixed(3)}`
    setState({
      status: 'granted',
      location: result.location,
      manualAddress: null,
      manualOverride: false,
      shortLabel,
      error: null,
    })
  } else {
    const isDenied =
      result.error.includes('մերժված') ||
      result.error.includes('Թույլատրեք') ||
      result.error.includes('անջատված')
    const preserveManual = Boolean(state.manualAddress) && !options?.userInitiated
    setState({
      status: isDenied ? 'denied' : 'error',
      error: result.error,
      ...(preserveManual
        ? {
            shortLabel: extractShortLabel(state.manualAddress ?? undefined) || state.manualAddress,
          }
        : {}),
    })
  }
}

export function setManualAddress(address: string) {
  const trimmed = address.trim()
  if (trimmed.length < 2) return
  activeController?.abort()
  writeManualAddress(trimmed)
  setState({
    manualAddress: trimmed,
    manualOverride: true,
    shortLabel: extractShortLabel(trimmed) || trimmed,
    error: null,
  })
}

export function clearManualAddress() {
  writeManualAddress(null)
  const fallbackLabel = state.location
    ? extractShortLabel(state.location.resolvedAddress) ||
      `${state.location.lat.toFixed(3)}, ${state.location.lng.toFixed(3)}`
    : null
  setState({
    manualAddress: null,
    manualOverride: false,
    shortLabel: fallbackLabel,
  })
}

export function markManualLocationOverride() {
  setState({ manualOverride: true })
}

export function initDeviceLocation() {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  const savedManual = readManualAddress()
  if (savedManual) {
    setState({
      manualAddress: savedManual,
      manualOverride: true,
      shortLabel: extractShortLabel(savedManual) || savedManual,
      error: null,
    })
  }

  const cached = readCachedLocation()
  if (cached) {
    setState({
      status: 'granted',
      location: cached,
      ...(!savedManual ? { shortLabel: extractShortLabel(cached.resolvedAddress) } : {}),
      error: null,
    })
  }

  if (savedManual) {
    return
  }

  if (navigator.permissions?.query) {
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((perm) => {
        perm.onchange = () => {
          if (state.manualOverride) return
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
