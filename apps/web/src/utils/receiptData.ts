import { getPaymentMethodLabel } from '~/constants/orders'
import type { OrderRecord, StoreContact } from '~/types/shop'
import { formatOrderFullAddress } from '~/utils/deliveryZones'
import { formatDram } from '~/utils/format'

export interface ReceiptItem {
  name: string
  subtitle: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface ReceiptData {
  storeName: string
  storePhone?: string
  storeAddress?: string
  orderNumber: string
  dateText: string
  customerName: string
  phone: string
  address: string
  paymentLabel: string
  items: ReceiptItem[]
  totalItemsCount: number
  subtotal: number
  deliveryFee: number
  deliveryDistanceKm?: number | null
  deliveryDistanceSource?: 'road' | 'estimate' | 'direct' | null
  total: number
  notes?: string | null
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatReceiptDate(iso?: string): string {
  const date = iso ? new Date(iso) : new Date()
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date
  return `${pad2(safeDate.getDate())}.${pad2(safeDate.getMonth() + 1)}.${safeDate.getFullYear()}, ${pad2(safeDate.getHours())}:${pad2(safeDate.getMinutes())}`
}

export function buildReceiptFilename(orderNumber: string): string {
  const cleanOrder = orderNumber.replace(/^#/, '').replace(/[^a-zA-Z0-9_-]/g, '')
  return `plus-minus-check-${cleanOrder}.png`
}

export function formatReceiptItemSubtitle(item: {
  variantLabel?: string | null
  selectedPack?: string | null
  quantity: number
  unitPrice: number
}): string {
  const variant = item.variantLabel?.trim() || ''
  const pack = item.selectedPack?.trim() || ''
  const descriptors: string[] = []
  if (variant) descriptors.push(variant)
  if (pack && pack.toLowerCase() !== variant.toLowerCase()) {
    descriptors.push(pack)
  }
  descriptors.push(`${item.quantity} × ${formatDram(item.unitPrice)}`)
  return descriptors.join(' · ')
}

export function buildReceiptDataFromOrder(
  order: OrderRecord,
  contact?: StoreContact | null,
): ReceiptData {
  const items: ReceiptItem[] = (order.items ?? []).map((it) => ({
    name: it.productName,
    subtitle: formatReceiptItemSubtitle({
      variantLabel: it.variantLabel,
      selectedPack: it.selectedPack,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    }),
    quantity: it.quantity,
    unitPrice: it.unitPrice,
    lineTotal: it.lineTotal,
  }))
  const totalItemsCount =
    items.reduce((sum, it) => sum + it.quantity, 0) || order.itemCount || 0

  return {
    storeName: contact?.companyName?.trim() || 'Plus-Minus',
    ...(contact?.phone?.trim() ? { storePhone: contact.phone.trim() } : {}),
    ...(contact?.address?.trim() ? { storeAddress: contact.address.trim() } : {}),
    orderNumber: order.id,
    dateText: formatReceiptDate(order.createdAt),
    customerName: order.customerName,
    phone: order.phone,
    address: formatOrderFullAddress(order.deliveryDistrict, order.address),
    paymentLabel: getPaymentMethodLabel(order.payment),
    items,
    totalItemsCount,
    subtotal: typeof order.subtotal === 'number' ? order.subtotal : order.total - (order.deliveryFee ?? 0),
    deliveryFee: typeof order.deliveryFee === 'number' ? order.deliveryFee : 0,
    deliveryDistanceKm: order.deliveryDistanceKm ?? null,
    deliveryDistanceSource: order.deliveryDistanceSource ?? null,
    total: order.total,
    notes: order.notes ?? null,
  }
}
