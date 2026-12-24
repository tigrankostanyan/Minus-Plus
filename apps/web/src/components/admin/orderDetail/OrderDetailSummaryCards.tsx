import { Clock } from 'lucide-react'
import {
  DELIVERY_TIMEFRAME_PRESETS,
  ORDER_ALLOWED_TRANSITIONS,
  formatConfirmedOrderMessage,
  getOrderStatusLabel,
  getPaymentMethodLabel,
} from '~/constants/orders'
import type { AdminOrder, OrderStatus, PaymentStatus } from '~/services/adminApi'
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS, AdminSelect } from '../AdminFormControls'
import { ORDER_STATUS_OPTIONS, PAYMENT_STATUS_OPTIONS } from './orderStatusHelpers'

interface OrderDetailSummaryCardsProps {
  activeOrder: AdminOrder
  status: OrderStatus
  paymentStatus: PaymentStatus
  deliveryTimeframe: string
  showTimeframeEditor: boolean
  needsTimeframe: boolean
  onStatusChange: (next: OrderStatus) => void
  onPaymentStatusChange: (next: PaymentStatus) => void
  onDeliveryTimeframeChange: (value: string) => void
}

export function OrderDetailSummaryCards({
  activeOrder,
  status,
  paymentStatus,
  deliveryTimeframe,
  showTimeframeEditor,
  needsTimeframe,
  onStatusChange,
  onPaymentStatusChange,
  onDeliveryTimeframeChange,
}: OrderDetailSummaryCardsProps) {
  const validStatuses = new Set<OrderStatus>([
    activeOrder.status,
    ...(ORDER_ALLOWED_TRANSITIONS[activeOrder.status] ?? []),
  ])
  const statusOptions = ORDER_STATUS_OPTIONS.filter((opt) => validStatuses.has(opt)).map((opt) => ({
    value: opt,
    label: getOrderStatusLabel(opt),
  }))

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 text-xs sm:grid-cols-2">
        <div>
          <span className="mb-1 block text-[11px] font-semibold text-[#6B7280]">
            Պատվերի ընթացք
          </span>
          <AdminSelect
            size="sm"
            value={status}
            onChange={(val) => onStatusChange(val as OrderStatus)}
            ariaLabel="Պատվերի ընթացք"
            options={statusOptions}
          />
        </div>
        <div>
          <span className="mb-1 block text-[11px] font-semibold text-[#6B7280]">
            Վճարում ({getPaymentMethodLabel(activeOrder.paymentMethod)})
          </span>
          <AdminSelect
            size="sm"
            value={paymentStatus}
            onChange={(val) => onPaymentStatusChange(val as PaymentStatus)}
            ariaLabel="Վճարման կարգավիճակ"
            options={PAYMENT_STATUS_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.label,
            }))}
          />
        </div>
      </div>

      {showTimeframeEditor && (
        <div className="space-y-2.5 rounded-xl border border-[#A8EDCC] bg-[#F3FDF8] p-3.5 text-xs">
          <label htmlFor="order-delivery-timeframe" className={ADMIN_LABEL_CLASS}>
            <span className="inline-flex items-center gap-1.5 text-[#0E9F5A]">
              <Clock className="h-3.5 w-3.5" />
              <span>Առաքման ժամկետ {needsTimeframe ? '*' : ''}</span>
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            {DELIVERY_TIMEFRAME_PRESETS.map((preset) => {
              const selected = deliveryTimeframe.trim() === preset
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onDeliveryTimeframeChange(preset)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                    selected
                      ? 'border-[#10B468] bg-[#E6FCF1] text-[#0E9F5A]'
                      : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#A8EDCC]'
                  }`}
                >
                  {preset}
                </button>
              )
            })}
          </div>
          <input
            id="order-delivery-timeframe"
            name="deliveryTimeframe"
            type="text"
            maxLength={120}
            value={deliveryTimeframe}
            onChange={(e) => onDeliveryTimeframeChange(e.target.value)}
            placeholder="Օրինակ՝ 30-45 րոպե, 1-1.5 ժամ, 2 ժամ"
            className={ADMIN_INPUT_CLASS}
          />
          {status === 'CONFIRMED' && deliveryTimeframe.trim() && (
            <p className="rounded-lg bg-white px-3 py-2 text-[11px] font-semibold text-[#145335]">
              {formatConfirmedOrderMessage(
                activeOrder.customerName,
                activeOrder.orderNumber,
                deliveryTimeframe.trim(),
              )}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
