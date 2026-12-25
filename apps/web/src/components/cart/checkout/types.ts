import type { useCartItems } from '~/hooks/useShopStore'
import type { CheckoutPaymentMethod, OrderLocation } from '~/types/shop'
import {
  getCartItemUnitPrice,
  getLineStockUnits,
  getVariantStockKey,
  hasOrderableProductPrice,
} from '~/utils/cartHelpers'
import { getMaxPackQuantity } from '~/utils/format'
import { isValidArmenianPhone, PHONE_ERROR_MESSAGE } from '~/utils/phone'
import { getEffectiveStock } from '~/utils/stockStorage'

export type CheckoutStep = 'form' | 'confirm' | 'done'
export type CheckoutField = 'name' | 'phone' | 'address' | 'deliveryTimeframe'
export type FieldErrors = Partial<Record<CheckoutField, string>>

export interface PendingDisplayItem {
  key: string
  productName: string
  variantLabel?: string
  variantColor?: string
  selectedPack: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export type PendingOrderPayload = {
  customerName: string
  phone: string
  address: string
  deliveryDistrict: string
  payment: CheckoutPaymentMethod
  notes?: string
  deliveryTimeframe?: string
  location?: OrderLocation
  items: Array<{
    productId: string
    selectedPack: string
    quantity: number
    variantId?: string
    expectedUnitPrice?: number
  }>
  displayItems?: PendingDisplayItem[]
  totalItemsCount: number
  subtotal: number
  deliveryFee: number
  deliveryDistanceKm?: number
  deliveryFeePerKm?: number
  deliveryDistanceSource?: 'road' | 'estimate' | 'direct'
  isFreeDelivery?: boolean
  priceChanged?: boolean
  total: number
}

export const TURNSTILE_REQUIRED_ERROR = 'Խնդրում ենք անցնել անվտանգության ստուգումը։'
export const TURNSTILE_EXPIRED_ERROR =
  'Անվտանգության ստուգման ժամկետը լրացել է։ Խնդրում ենք կրկին հաստատել։'
export const TURNSTILE_MISCONFIGURED_ERROR =
  'Անվտանգության ստուգումը ժամանակավորապես անհասանելի է։ Խնդրում ենք փորձել ավելի ուշ։'

export function buildLiveOrderItems(
  cartItems: ReturnType<typeof useCartItems>,
  overrides: Record<string, number>,
): {
  items: PendingOrderPayload['items']
  displayItems: PendingDisplayItem[]
  totalItemsCount: number
} {
  const activeItems: PendingOrderPayload['items'] = []
  const displayItems: PendingDisplayItem[] = []
  let totalItemsCount = 0
  const remainingStockByKey = new Map<string, number>()

  for (const item of cartItems) {
    const unitPrice = getCartItemUnitPrice(item)
    if (!hasOrderableProductPrice(item.product, item.selectedPack) || unitPrice <= 0) {
      continue
    }
    const pid = item.product.id
    const stockKey = getVariantStockKey(pid, item.variantId)
    const baseStock = item.variant ? item.variant.stock : item.product.stock
    const remaining = remainingStockByKey.has(stockKey)
      ? remainingStockByKey.get(stockKey)!
      : getEffectiveStock(stockKey, baseStock, overrides)
    const effectiveQty = Math.min(
      item.quantity,
      getMaxPackQuantity(remaining, item.product.unit, item.product.packOptions, item.selectedPack),
    )
    if (effectiveQty <= 0) continue
    remainingStockByKey.set(
      stockKey,
      Math.max(0, remaining - getLineStockUnits(item.product, item.selectedPack, effectiveQty)),
    )

    activeItems.push({
      productId: pid,
      selectedPack: item.selectedPack,
      quantity: effectiveQty,
      expectedUnitPrice: unitPrice,
      ...(item.variantId ? { variantId: item.variantId } : {}),
    })
    displayItems.push({
      key: `${pid}::${item.selectedPack}::${item.variantId ?? ''}`,
      productName: item.product.name,
      ...(item.variant?.label ? { variantLabel: item.variant.label } : {}),
      ...(item.variant?.color ? { variantColor: item.variant.color } : {}),
      selectedPack: item.selectedPack,
      quantity: effectiveQty,
      unitPrice,
      lineTotal: unitPrice * effectiveQty,
    })
    totalItemsCount += effectiveQty
  }

  return { items: activeItems, displayItems, totalItemsCount }
}

export function validateCheckoutFields(input: {
  name: string
  phone: string
  address: string
  location: OrderLocation | null
  fallbackDistrict: string
}): {
  trimmedName: string
  trimmedPhone: string
  finalAddress: string
  errors: FieldErrors
} {
  const trimmedName = input.name.trim()
  const trimmedPhone = input.phone.trim()
  const trimmedAddress = input.address.trim()
  const finalAddress =
    trimmedAddress.length >= 4
      ? trimmedAddress
      : input.location
        ? input.location.resolvedAddress ||
          `${input.fallbackDistrict} (GPS: ${input.location.lat.toFixed(5)}, ${input.location.lng.toFixed(5)})`
        : ''

  const errors: FieldErrors = {}
  if (trimmedName.length < 2) errors.name = 'Մուտքագրեք Անուն Ազգանուն (առնվազն 2 նիշ)'
  if (!isValidArmenianPhone(trimmedPhone)) errors.phone = PHONE_ERROR_MESSAGE
  if (finalAddress.length < 4 || finalAddress.endsWith(',')) {
    errors.address = 'Մուտքագրեք առաքման հասցեն (առնվազն 4 նիշ)'
  }

  return { trimmedName, trimmedPhone, finalAddress, errors }
}
