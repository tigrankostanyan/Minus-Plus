import { useSyncExternalStore } from 'react'
import type { OrderLocation } from '~/types/shop'
import {
  createEmptyDeliverySelection,
  makeDeliveryQuoteKey,
  resolveEffectiveDeliveryQuote,
  type CachedServerQuote,
  type DeliverySelectionState,
  type EffectiveDeliveryQuote,
} from './deliveryLocationQuote'

export {
  makeDeliveryQuoteKey,
  resolveEffectiveDeliveryQuote,
  type CachedServerQuote,
  type DeliverySelectionState,
  type EffectiveDeliveryQuote,
}

const STORAGE_KEY = 'pm_delivery_selection_v2'
const LEGACY_STORAGE_KEY = 'pm_delivery_selection_v1'
const SSR_SNAPSHOT: DeliverySelectionState = createEmptyDeliverySelection()

let state: DeliverySelectionState = createEmptyDeliverySelection()
let hydrated = false
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function persist() {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(LEGACY_STORAGE_KEY)
    if (!state.location && !state.address.trim() && !state.addressDetails.trim()) {
      window.sessionStorage.removeItem(STORAGE_KEY)
      return
    }
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        location: state.location,
        address: state.address,
        addressDetails: state.addressDetails,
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
    window.sessionStorage.removeItem(LEGACY_STORAGE_KEY)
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
    const address = typeof parsed.address === 'string' ? parsed.address : ''
    state = {
      location: validLoc,
      address,
      addressDetails: typeof parsed.addressDetails === 'string' ? parsed.addressDetails : '',
      // Never trust a persisted serverQuote across reloads — re-fetch fresh server rules.
      serverQuote: null,
      quoting: Boolean(validLoc),
      quoteError: null,
      selectionSeq: 0,
      userInteracted: Boolean(validLoc || address.trim()),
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

export function getDeliverySelectionSeq(): number {
  hydrateOnce()
  return state.selectionSeq
}

export function advanceDeliverySelectionSeq(): number {
  hydrateOnce()
  const nextSeq = state.selectionSeq + 1
  updateState({ selectionSeq: nextSeq }, false)
  return nextSeq
}

export function setDeliveryPoint(location: OrderLocation, addressOverride?: string): number {
  hydrateOnce()
  const nextSeq = state.selectionSeq + 1
  updateState({
    location,
    ...(addressOverride !== undefined ? { address: addressOverride } : {}),
    serverQuote: null,
    quoting: true,
    quoteError: null,
    selectionSeq: nextSeq,
    userInteracted: true,
  })
  return nextSeq
}

export function updateDeliveryPointAddress(
  seq: number,
  location: { lat: number; lng: number },
  resolvedAddress: string,
): void {
  hydrateOnce()
  if (seq !== state.selectionSeq || !state.location) return
  if (
    makeDeliveryQuoteKey(state.location.lat, state.location.lng) !==
    makeDeliveryQuoteKey(location.lat, location.lng)
  ) {
    return
  }
  updateState({ location: { ...state.location, resolvedAddress }, address: resolvedAddress })
}

export function editDeliveryAddressSearch(address: string): number {
  hydrateOnce()
  const nextSeq = state.selectionSeq + 1
  updateState({
    address,
    location: null,
    serverQuote: null,
    quoting: false,
    quoteError: null,
    selectionSeq: nextSeq,
    userInteracted: true,
  })
  return nextSeq
}

export function clearDeliveryAddress(): number {
  hydrateOnce()
  const nextSeq = state.selectionSeq + 1
  updateState({
    address: '',
    location: null,
    serverQuote: null,
    quoting: false,
    quoteError: null,
    selectionSeq: nextSeq,
    userInteracted: true,
  })
  return nextSeq
}

export function setDeliveryAddressDetails(addressDetails: string): void {
  hydrateOnce()
  updateState({ addressDetails })
}

export function setDeliveryServerQuote(seq: number, quote: CachedServerQuote | null): boolean {
  hydrateOnce()
  if (seq !== state.selectionSeq) return false
  if (
    quote &&
    state.location &&
    makeDeliveryQuoteKey(state.location.lat, state.location.lng) !== quote.key
  ) {
    return false
  }
  updateState({ serverQuote: quote, quoting: false, quoteError: null }, false)
  return true
}

export function setDeliveryQuoteStatus(
  seq: number,
  quoting: boolean,
  quoteError: string | null = null,
): boolean {
  hydrateOnce()
  if (seq !== state.selectionSeq) return false
  updateState({ quoting, quoteError }, false)
  return true
}

export function clearDeliverySelection(): void {
  hydrateOnce()
  updateState({
    ...createEmptyDeliverySelection(),
    selectionSeq: state.selectionSeq + 1,
  })
}

export function syncFromDeviceLocationIfEmpty(
  deviceLoc: { location: OrderLocation | null; manualAddress: string | null } | null,
): void {
  hydrateOnce()
  if (state.userInteracted || state.location || state.address.trim() || !deviceLoc?.location) return
  const nextAddress =
    deviceLoc.manualAddress?.trim() || deviceLoc.location.resolvedAddress?.trim() || ''
  setDeliveryPoint(deviceLoc.location, nextAddress)
}

export function __resetDeliverySelectionForTests(): void {
  hydrated = true
  state = createEmptyDeliverySelection()
  emit()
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

export function useDeliverySelection(): DeliverySelectionState {
  return useSyncExternalStore(subscribe, getSnapshot, () => SSR_SNAPSHOT)
}
