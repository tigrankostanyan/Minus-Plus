export const ORDER_STATUSES = [
  'PENDING_APPROVAL',
  'CONFIRMED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const CHECKOUT_PAYMENT_METHODS = ['cash', 'idram', 'telcell'] as const
export type CheckoutPaymentMethod = (typeof CHECKOUT_PAYMENT_METHODS)[number]
export type OrderPaymentMethod = CheckoutPaymentMethod | 'card'

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_APPROVAL: 'Սպասում է հաստատման',
  CONFIRMED: 'Հաստատված',
  OUT_FOR_DELIVERY: 'Ճանապարհին է',
  DELIVERED: 'Առաքված է',
  CANCELLED: 'Չեղարկված է',
}

export const ORDER_ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_APPROVAL: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CANCELLED'],
  OUT_FOR_DELIVERY: ['CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
}

export const PAYMENT_METHOD_OPTIONS: ReadonlyArray<{
  value: CheckoutPaymentMethod
  label: string
  description: string
}> = [
  { value: 'cash', label: 'Կանխիկ', description: 'Վճարում առաքիչին տեղում' },
  { value: 'idram', label: 'Idram', description: 'Արագ փոխանցում Idram-ով' },
  { value: 'telcell', label: 'Telcell', description: 'Վճարում Telcell Wallet-ով' },
]

export const DELIVERY_TIMEFRAME_PRESETS = ['30-45 րոպե', '1-1.5 ժամ', '2 ժամ'] as const

const LEGACY_STATUS_MAP: Record<string, OrderStatus> = {
  'Ընդունված է': 'PENDING_APPROVAL',
  'Պատրաստվում է': 'CONFIRMED',
  'Ճանապարհին է': 'OUT_FOR_DELIVERY',
  'Առաքված է': 'DELIVERED',
  'Չեղարկված է': 'CANCELLED',
}

export function normalizeOrderStatus(status?: string | null): OrderStatus {
  const raw = typeof status === 'string' ? status.trim() : ''
  if ((ORDER_STATUSES as readonly string[]).includes(raw)) {
    return raw as OrderStatus
  }
  return LEGACY_STATUS_MAP[raw] ?? 'PENDING_APPROVAL'
}

export function getOrderStatusLabel(status?: string | null): string {
  const normalized = normalizeOrderStatus(status)
  return ORDER_STATUS_LABELS[normalized]
}

export function isActiveOrderStatus(status?: string | null): boolean {
  const normalized = normalizeOrderStatus(status)
  return (
    normalized === 'PENDING_APPROVAL' ||
    normalized === 'CONFIRMED' ||
    normalized === 'OUT_FOR_DELIVERY'
  )
}

export function getPaymentMethodLabel(method?: string | null): string {
  switch (method) {
    case 'cash':
      return 'Կանխիկ'
    case 'idram':
      return 'Idram'
    case 'telcell':
      return 'Telcell'
    case 'card':
      return 'Քարտով'
    default:
      return method || 'Կանխիկ'
  }
}

export function formatConfirmedOrderMessage(
  fullName?: string | null,
  orderId?: string | null,
  deliveryTimeframe?: string | null,
): string {
  const cleanName = (typeof fullName === 'string' ? fullName.trim() : '') || 'Հարգելի հաճախորդ'
  const cleanId = (typeof orderId === 'string' ? orderId.trim() : '').replace(/^#+/, '')
  const cleanTimeframe = typeof deliveryTimeframe === 'string' ? deliveryTimeframe.trim() : ''
  return `${cleanName} ջան, Ձեր #${cleanId} պատվերը հաստատված է։ Առաքումը կլինի ${cleanTimeframe}-ի ընթացքում Ձեր նշված հասցեով։`
}
