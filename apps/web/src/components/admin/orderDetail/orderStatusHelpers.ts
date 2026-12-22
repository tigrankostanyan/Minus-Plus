import { ORDER_STATUSES } from '~/constants/orders'
import type { OrderStatus, PaymentStatus } from '~/services/adminApi'
import type { PillTone } from '../AdminUi'

export const ORDER_STATUS_OPTIONS: readonly OrderStatus[] = ORDER_STATUSES

export const PAYMENT_STATUS_OPTIONS: Array<{ value: PaymentStatus; label: string }> = [
  { value: 'pending', label: 'Վճարված չէ' },
  { value: 'paid', label: 'Վճարված է' },
  { value: 'refunded', label: 'Վերադարձված' },
]

export function getOrderStatusTone(status: string): PillTone {
  switch (status) {
    case 'CONFIRMED':
    case 'DELIVERED':
    case 'Առաքված է':
      return 'emerald'
    case 'PENDING_APPROVAL':
    case 'Ընդունված է':
    case 'Պատրաստվում է':
      return 'amber'
    case 'OUT_FOR_DELIVERY':
    case 'Ճանապարհին է':
      return 'sky'
    case 'CANCELLED':
    case 'Չեղարկված է':
      return 'rose'
    default:
      return 'slate'
  }
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  if (status === 'failed') return 'Վճարված չէ'
  return PAYMENT_STATUS_OPTIONS.find((x) => x.value === status)?.label ?? status
}
