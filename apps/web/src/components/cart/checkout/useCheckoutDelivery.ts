import { useMemo, useState } from 'react'
import type { OrderLocation, StoreContact } from '~/types/shop'
import {
  OTHER_DISTRICT_VALUE,
  evaluateDeliveryQuote,
  extractAddressSettlementSignal,
  extractLocationSettlementSignal,
  matchServedZone,
  mergeMapSuggestionWithManualAddress,
  normalizeDeliveryConfig,
} from '~/utils/deliveryZones'

interface UseCheckoutDeliveryParams {
  contact: StoreContact | null
  storedDistrict: string
  cartSubtotal: number
  address: string
  location: OrderLocation | null
  onPersistDistrict: (district: string) => void
  onClearGlobalError: () => void
}

export function useCheckoutDelivery({
  contact,
  storedDistrict,
  cartSubtotal,
  address,
  location,
  onPersistDistrict,
  onClearGlobalError,
}: UseCheckoutDeliveryParams) {
  const deliveryConfig = useMemo(() => normalizeDeliveryConfig(contact), [contact])
  const [selectedDistrict, setSelectedDistrict] = useState<string>(
    () => matchServedZone(storedDistrict, deliveryConfig.zones) ?? deliveryConfig.defaultZone,
  )
  const [customDistrict, setCustomDistrict] = useState('')

  const handleSelectDistrict = (nextValue: string) => {
    setSelectedDistrict(nextValue)
    onClearGlobalError()
    if (nextValue === OTHER_DISTRICT_VALUE) {
      return
    }
    const matched = matchServedZone(nextValue, deliveryConfig.zones)
    if (matched) {
      setCustomDistrict('')
      onPersistDistrict(matched)
    }
  }

  const handleCustomDistrictChange = (value: string) => {
    setCustomDistrict(value)
    onClearGlobalError()
  }

  const handleSwitchToDetectedZone = (zone: string) => {
    const matched = matchServedZone(zone, deliveryConfig.zones)
    if (!matched) return
    setSelectedDistrict(matched)
    setCustomDistrict('')
    onPersistDistrict(matched)
    onClearGlobalError()
  }

  const deliveryQuote = useMemo(
    () =>
      evaluateDeliveryQuote({
        contact,
        subtotal: cartSubtotal,
        selectedDistrict,
        customDistrict,
        address,
        location,
      }),
    [contact, cartSubtotal, selectedDistrict, customDistrict, address, location],
  )

  const previewMergedSuggestion = (currentAddress: string, suggestionAddress: string): string => {
    const locSig = extractLocationSettlementSignal(
      { lat: 0, lng: 0, mapsUrl: '', resolvedAddress: suggestionAddress },
      deliveryConfig.zones,
    )
    const addrSig = extractAddressSettlementSignal(suggestionAddress, deliveryConfig.zones)
    const matchedZone =
      locSig.kind === 'served'
        ? locSig.matchedZone
        : addrSig.kind === 'served'
          ? addrSig.matchedZone
          : null
    return mergeMapSuggestionWithManualAddress(currentAddress, suggestionAddress, matchedZone)
  }

  const buildMergedAddressFromSuggestion = (
    currentAddress: string,
    suggestionAddress: string,
  ): string => {
    const locSig = extractLocationSettlementSignal(
      { lat: 0, lng: 0, mapsUrl: '', resolvedAddress: suggestionAddress },
      deliveryConfig.zones,
    )
    const addrSig = extractAddressSettlementSignal(suggestionAddress, deliveryConfig.zones)
    const matchedZone =
      locSig.kind === 'served'
        ? locSig.matchedZone
        : addrSig.kind === 'served'
          ? addrSig.matchedZone
          : null
    if (matchedZone) {
      setSelectedDistrict(matchedZone)
      setCustomDistrict('')
      onPersistDistrict(matchedZone)
    }
    return mergeMapSuggestionWithManualAddress(currentAddress, suggestionAddress, matchedZone)
  }

  return {
    deliveryConfig,
    selectedDistrict,
    customDistrict,
    deliveryQuote,
    handleSelectDistrict,
    handleCustomDistrictChange,
    handleSwitchToDetectedZone,
    previewMergedSuggestion,
    buildMergedAddressFromSuggestion,
  }
}
