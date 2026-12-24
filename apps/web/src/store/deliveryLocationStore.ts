import { useSyncExternalStore } from 'react'
import type { OrderLocation, StoreContact } from '~/types/shop'
import {
  estimateLocalDeliveryQuote,
  getDeliveryFeePerKm,
} from '~/utils/deliveryDistance'

const STORAGE_KEY = 'pm_delivery_selection_v1'

export interface CachedServerQuote {
  key: string
  distanceKm: number
  feePerKm: number
  rawDeliveryFee: number
  source: 'road' | 'estimate' | 'direct'
}

export interface DeliverySelectionState {
  location: OrderLocation | null
  address: string
  serverQuote: CachedServerQuote | null
  quoting: boolean
  quoteError: string | null
}

let state: DeliverySelectionState = {
  location: null,
  address: '',
  serverQuote: null,
  quoting: false,
  quoteError: null,
}

let hydrated = false
const listeners = new Set<() => void>()

export function makeDeliveryQuoteKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`
}

function emit() {
  for (const listener of listeners) listener()
}

function persist() {
  if (typeof window === 'undefined') return
  try {
    if (!state.location && !state.address.trim()) {
      window.sessionStorage.removeItem(STORAGE_KEY)
      return
    }
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        location: state.location,
        address: state.address,
        serverQuote: state.serverQuote,
      }),
    )
  } catch {
    // ignore storage errors
  }
}

function hydrateOnce() {
  if (hydrated || typeof window === 'undefined') return
  hydrated = true
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Partial<DeliverySelectionState>
    const loc = parsed.location
    const validLoc =
      loc &&
      typeof loc === 'object' &&
      Number.isFinite(Number(loc.lat)) &&
      Number.isFinite(Number(loc.lng))
        ? {
            ...loc,
            lat: Number(loc.lat),
            lng: Number(loc.lng),
            mapsUrl: typeof loc.mapsUrl === 'string' ? loc.mapsUrl : '',
          }
        : null
    state = {
      location: validLoc,
      address: typeof parsed.address === 'string' ? parsed.address : '',
      serverQuote:
        parsed.serverQuote && typeof parsed.serverQuote.key === 'string'
          ? parsed.serverQuote
          : null,
      quoting: false,
      quoteError: null,
    }
  } catch {
    // ignore corrupt session cache
  }
}

function updateState(patch: Partial<DeliverySelectionState>, save = true) {
  state = { ...state, ...patch }
  if (save) persist()
  emit()
}

export function setDeliveryPoint(location: OrderLocation, addressOverride?: string) {
  hydrateOnce()
  const key = makeDeliveryQuoteKey(location.lat, location.lng)
  const keepQuote = state.serverQuote?.key === key ? state.serverQuote : null
  updateState({
    location,
    ...(addressOverride !== undefined ? { address: addressOverride } : {}),
    serverQuote: keepQuote,
    quoteError: null,
  })
}

export function setDeliveryAddress(address: string) {
  hydrateOnce()
  updateState({ address })
}

export function setDeliveryServerQuote(quote: CachedServerQuote | null) {
  hydrateOnce()
  updateState({ serverQuote: quote, quoting: false, quoteError: null })
}

export function setDeliveryQuoteStatus(quoting: boolean, quoteError: string | null = null) {
  hydrateOnce()
  updateState({ quoting, quoteError }, false)
}

export function clearDeliverySelection() {
  hydrateOnce()
  updateState({
    location: null,
    address: '',
    serverQuote: null,
    quoting: false,
    quoteError: null,
  })
}

export function syncFromDeviceLocationIfEmpty(
  deviceLoc: { location: OrderLocation | null; manualAddress: string | null } | null,
) {
  hydrateOnce()
  if (state.location || !deviceLoc?.location) return
  const nextAddress =
    state.address.trim() ||
    deviceLoc.manualAddress?.trim() ||
    deviceLoc.location.resolvedAddress?.trim() ||
    ''
  setDeliveryPoint(deviceLoc.location, nextAddress)
}

export interface EffectiveDeliveryQuote {
  hasLocation: boolean
  distanceKm: number
  feePerKm: number
  deliveryFee: number
  rawDeliveryFee: number
  isFree: boolean
  source: 'road' | 'estimate' | 'direct' | 'local'
}

export function resolveEffectiveDeliveryQuote(params: {
  location: OrderLocation | null
  serverQuote: CachedServerQuote | null
  contact: StoreContact | null
  subtotal: number
}): EffectiveDeliveryQuote | null {
  const { location, serverQuote, contact, subtotal } = params
  if (!location) return null
  const key = makeDeliveryQuoteKey(location.lat, location.lng)
  const freeThreshold = Math.max(0, Number(contact?.freeDeliveryThreshold ?? 0))
  const sub = Number(subtotal) || 0
  const isFree = sub > 0 && freeThreshold > 0 && sub >= freeThreshold

  if (serverQuote && serverQuote.key === key) {
    const feePerKm =
      Number.isFinite(Number(contact?.deliveryFeePerKm))
        ? getDeliveryFeePerKm(contact)
        : serverQuote.feePerKm
    const rawDeliveryFee = Math.round(serverQuote.distanceKm * feePerKm)
    return {
      hasLocation: true,
      distanceKm: serverQuote.distanceKm,
      feePerKm,
      rawDeliveryFee,
      deliveryFee: sub <= 0 || isFree ? 0 : rawDeliveryFee,
      isFree,
      source: serverQuote.source,
    }
  }

  const local = estimateLocalDeliveryQuote({
    contact,
    subtotal,
    lat: location.lat,
    lng: location.lng,
  })
  return {
    hasLocation: true,
    distanceKm: local.distanceKm,
    feePerKm: local.feePerKm,
    deliveryFee: local.deliveryFee,
    rawDeliveryFee: local.rawDeliveryFee,
    isFree: local.isFree,
    source: 'local',
  }
}

function subscribe(listener: () => void) {
  hydrateOnce()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): DeliverySelectionState {
  hydrateOnce()
  return state
}

const SSR_SNAPSHOT: DeliverySelectionState = {
  location: null,
  address: '',
  serverQuote: null,
  quoting: false,
  quoteError: null,
}

export function useDeliverySelection(): DeliverySelectionState {
  return useSyncExternalStore(subscribe, getSnapshot, () => SSR_SNAPSHOT)
}
