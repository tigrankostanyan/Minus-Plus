import type { OrderLocation, StoreContact } from '~/types/shop'
import { FALLBACK_DELIVERY_DISTRICT } from './deliverySettlementData'
import {
  extractAddressSettlementSignal,
  extractLocationSettlementSignal,
  formatOrderFullAddress,
  matchServedZone,
  mergeMapSuggestionWithManualAddress,
  normalizeOrderAddress,
  normalizeSettlementToken,
  stripRedundantDistrictPrefix,
  type SettlementSignal,
} from './deliveryAddressUtils'

export {
  extractAddressSettlementSignal,
  extractLocationSettlementSignal,
  formatOrderFullAddress,
  matchServedZone,
  mergeMapSuggestionWithManualAddress,
  normalizeOrderAddress,
  normalizeSettlementToken,
  stripRedundantDistrictPrefix,
  type SettlementSignal,
}

export const OTHER_DISTRICT_VALUE = '__other__'

export interface DeliveryConfig {
  zones: string[]
  defaultZone: string
  deliveryFee: number
  freeDeliveryThreshold: number
  deliveryDuration: string
  phone: string
}

export type DeliveryZoneMismatch = {
  source: 'address' | 'map'
  detectedZone: string
}

export type DeliveryQuote =
  | {
      status: 'standard'
      zone: string
      deliveryFee: number
      baseDeliveryFee: number
      freeDeliveryThreshold: number
      total: number
      cleanAddress: string
      zoneMismatch: DeliveryZoneMismatch | null
      canCheckout: boolean
    }
  | {
      status: 'individual'
      reason: 'unserved_district' | 'outside_address' | 'outside_map_location'
      requestedZone: string
      deliveryFee: null
      total: null
      zones: string[]
      phone: string
      canCheckout: false
    }

export type DeliveryLookupResult =
  | {
      status: 'standard'
      zone: string
      deliveryFee: number
      freeDeliveryThreshold: number
      deliveryDuration: string
    }
  | {
      status: 'individual'
      query: string
      phone: string
      zones: string[]
    }

export function normalizeDeliveryConfig(contact: StoreContact | null): DeliveryConfig {
  const cleaned = Array.isArray(contact?.deliveryDistricts)
    ? Array.from(new Set(contact.deliveryDistricts.map((d) => String(d ?? '').trim()).filter(Boolean)))
    : []
  const configuredDefault =
    typeof contact?.defaultDeliveryDistrict === 'string'
      ? contact.defaultDeliveryDistrict.trim()
      : ''
  const zones = cleaned.length > 0 ? cleaned : [configuredDefault || FALLBACK_DELIVERY_DISTRICT]
  const defaultZone =
    configuredDefault && zones.includes(configuredDefault) ? configuredDefault : zones[0]!
  const feeNum = Number(contact?.deliveryFee ?? 800)
  const thresholdNum = Number(contact?.freeDeliveryThreshold ?? 10000)

  return {
    zones,
    defaultZone,
    deliveryFee: Number.isFinite(feeNum) ? Math.max(0, Math.round(feeNum)) : 800,
    freeDeliveryThreshold: Number.isFinite(thresholdNum) ? Math.max(0, Math.round(thresholdNum)) : 10000,
    deliveryDuration:
      contact?.deliveryDuration?.trim() ||
      contact?.workingHours?.deliveryDuration?.trim() ||
      '35-50 րոպե',
    phone: contact?.phone?.trim() || '',
  }
}

export function calculateStandardDeliveryFee(
  subtotal: number,
  config: Pick<DeliveryConfig, 'deliveryFee' | 'freeDeliveryThreshold'>,
): number {
  const sub = Number(subtotal) || 0
  const threshold = Number(config.freeDeliveryThreshold) || 0
  const fee = Math.max(0, Math.round(Number(config.deliveryFee) || 0))
  if (sub <= 0 || threshold <= 0 || sub >= threshold) return 0
  return fee
}

export function evaluateDeliveryZoneLookup(
  contact: StoreContact | null,
  query: string | null,
): DeliveryLookupResult | null {
  const clean = (query ?? '').trim()
  if (!clean) return null
  const config = normalizeDeliveryConfig(contact)
  const matchedZone = matchServedZone(clean, config.zones)
  if (matchedZone) {
    return {
      status: 'standard',
      zone: matchedZone,
      deliveryFee: config.deliveryFee,
      freeDeliveryThreshold: config.freeDeliveryThreshold,
      deliveryDuration: config.deliveryDuration,
    }
  }
  return { status: 'individual', query: clean, phone: config.phone, zones: config.zones }
}

export function evaluateDeliveryQuote(params: {
  contact: StoreContact | null
  subtotal: number
  selectedDistrict: string
  customDistrict?: string
  address: string
  location?: OrderLocation | null
}): DeliveryQuote {
  const config = normalizeDeliveryConfig(params.contact)
  const custom = (params.customDistrict ?? '').trim()
  const isOther = params.selectedDistrict === OTHER_DISTRICT_VALUE
  const customMatchedZone = isOther && custom ? matchServedZone(custom, config.zones) : null

  if (isOther && !customMatchedZone) {
    return {
      status: 'individual',
      reason: 'unserved_district',
      requestedZone: custom || 'Այլ բնակավայր',
      deliveryFee: null,
      total: null,
      zones: config.zones,
      phone: config.phone,
      canCheckout: false,
    }
  }

  const addressSignal = extractAddressSettlementSignal(params.address, config.zones)
  if (addressSignal.kind === 'outside') {
    return {
      status: 'individual',
      reason: 'outside_address',
      requestedZone: addressSignal.detectedLabel,
      deliveryFee: null,
      total: null,
      zones: config.zones,
      phone: config.phone,
      canCheckout: false,
    }
  }

  const locationSignal = extractLocationSettlementSignal(params.location, config.zones)
  if (locationSignal.kind === 'outside') {
    return {
      status: 'individual',
      reason: 'outside_map_location',
      requestedZone: locationSignal.detectedLabel,
      deliveryFee: null,
      total: null,
      zones: config.zones,
      phone: config.phone,
      canCheckout: false,
    }
  }

  const activeZone = customMatchedZone ?? matchServedZone(params.selectedDistrict, config.zones) ?? config.defaultZone
  let zoneMismatch: DeliveryZoneMismatch | null = null
  if (addressSignal.kind === 'served' && addressSignal.matchedZone !== activeZone) {
    zoneMismatch = { source: 'address', detectedZone: addressSignal.matchedZone }
  } else if (locationSignal.kind === 'served' && locationSignal.matchedZone !== activeZone) {
    zoneMismatch = { source: 'map', detectedZone: locationSignal.matchedZone }
  }

  const deliveryFee = calculateStandardDeliveryFee(params.subtotal, config)
  const subtotal = Math.max(0, Math.round(Number(params.subtotal) || 0))
  return {
    status: 'standard',
    zone: activeZone,
    deliveryFee,
    baseDeliveryFee: config.deliveryFee,
    freeDeliveryThreshold: config.freeDeliveryThreshold,
    total: subtotal + deliveryFee,
    cleanAddress: normalizeOrderAddress(params.address, activeZone),
    zoneMismatch,
    canCheckout: !zoneMismatch,
  }
}
