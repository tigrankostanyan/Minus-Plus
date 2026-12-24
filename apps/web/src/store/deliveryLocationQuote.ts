import type { OrderLocation, StoreContact } from '~/types/shop'
import {
  getMaxDeliveryDistanceKm,
  getStoreCoords,
  isFreeDeliveryEligible,
} from '~/utils/deliveryDistance'

export interface CachedServerQuote {
  key: string
  storeKey: string
  distanceKm: number
  feePerKm: number
  rawDeliveryFee: number
  deliveryFee: number
  isFree: boolean
  freeDeliveryThreshold: number
  freeDeliveryMaxKm: number | null
  maxDeliveryDistanceKm: number
  source: 'road' | 'estimate' | 'direct'
}

export interface DeliverySelectionState {
  location: OrderLocation | null
  address: string
  addressDetails: string
  serverQuote: CachedServerQuote | null
  quoting: boolean
  quoteError: string | null
  selectionSeq: number
  userInteracted: boolean
}

export interface EffectiveDeliveryQuote {
  hasLocation: boolean
  distanceKm: number
  feePerKm: number
  deliveryFee: number
  rawDeliveryFee: number
  isFree: boolean
  freeDeliveryThreshold: number
  freeDeliveryMaxKm: number | null
  maxDeliveryDistanceKm: number
  source: 'road' | 'estimate' | 'direct'
}

export function makeDeliveryQuoteKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`
}

export function createEmptyDeliverySelection(): DeliverySelectionState {
  return {
    location: null,
    address: '',
    addressDetails: '',
    serverQuote: null,
    quoting: false,
    quoteError: null,
    selectionSeq: 0,
    userInteracted: false,
  }
}

export function resolveEffectiveDeliveryQuote(params: {
  location: OrderLocation | null
  serverQuote: CachedServerQuote | null
  contact: StoreContact | null
  subtotal: number
}): EffectiveDeliveryQuote | null {
  const { location, serverQuote, contact, subtotal } = params
  if (!location || !serverQuote) return null
  const key = makeDeliveryQuoteKey(location.lat, location.lng)
  const storeCoords = getStoreCoords(contact)
  const storeKey = makeDeliveryQuoteKey(storeCoords.lat, storeCoords.lng)
  if (serverQuote.key !== key || serverQuote.storeKey !== storeKey) return null

  const sub = Number(subtotal) || 0
  const rawDeliveryFee = Math.round(serverQuote.distanceKm * serverQuote.feePerKm)
  const isFree = isFreeDeliveryEligible({
    subtotal: sub,
    distanceKm: serverQuote.distanceKm,
    freeThreshold: serverQuote.freeDeliveryThreshold,
    freeMaxKm: serverQuote.freeDeliveryMaxKm,
  })

  return {
    hasLocation: true,
    distanceKm: serverQuote.distanceKm,
    feePerKm: serverQuote.feePerKm,
    rawDeliveryFee,
    deliveryFee: sub <= 0 || isFree ? 0 : rawDeliveryFee,
    isFree,
    freeDeliveryThreshold: serverQuote.freeDeliveryThreshold,
    freeDeliveryMaxKm: serverQuote.freeDeliveryMaxKm,
    maxDeliveryDistanceKm: serverQuote.maxDeliveryDistanceKm || getMaxDeliveryDistanceKm(contact),
    source: serverQuote.source,
  }
}
