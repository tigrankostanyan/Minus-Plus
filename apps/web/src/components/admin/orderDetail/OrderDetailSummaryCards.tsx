import { Clock, ExternalLink, MapPin, Phone, User } from 'lucide-react'
import {
  DELIVERY_TIMEFRAME_PRESETS,
  ORDER_ALLOWED_TRANSITIONS,
  formatConfirmedOrderMessage,
  getOrderStatusLabel,
  getPaymentMethodLabel,
} from '~/constants/orders'
import type { AdminOrder, OrderStatus, PaymentStatus } from '~/services/adminApi'
import { getSafeMapsUrl } from '~/utils/safeHtml'
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS, AdminSelect } from '../AdminFormControls'
import { StatusPill } from '../AdminUi'
import {
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  getOrderStatusTone,
} from './orderStatusHelpers'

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
  const mapsUrl = getSafeMapsUrl(
    activeOrder.locationMapsUrl,
    activeOrder.locationLat,
    activeOrder.locationLng,
  )

  const validStatuses = new Set<OrderStatus>([
    activeOrder.status,
    ...(ORDER_ALLOWED_TRANSITIONS[activeOrder.status] ?? []),
  ])
  const statusOptions = ORDER_STATUS_OPTIONS.filter((opt) => validStatuses.has(opt)).map((opt) => ({
    value: opt,
    label: getOrderStatusLabel(opt),
  }))

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 text-xs">
          <p className="font-bold text-[#1A2433]">Գնորդի տվյալներ</p>
          <div className="flex items-center gap-2 text-[#4B5563]">
            <User className="h-3.5 w-3.5 shrink-0 text-[#10B468]" />
            <span className="font-semibold text-[#1A2433]">{activeOrder.customerName}</span>
          </div>
          <div className="flex items-center gap-2 text-[#4B5563]">
            <Phone className="h-3.5 w-3.5 shrink-0 text-[#10B468]" />
            <a
              href={`tel:${activeOrder.phone.replace(/[^\d+]/g, '')}`}
              className="font-semibold text-[#0E9F5A] hover:underline"
            >
              {activeOrder.phone}
            </a>
          </div>
          <div className="flex items-start gap-2 text-[#4B5563]">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B468]" />
            <span>
              <strong className="text-[#1A2433]">{activeOrder.deliveryDistrict}</strong> —{' '}
              {activeOrder.address}
            </span>
          </div>
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#E6FCF1] px-2.5 py-1 text-[11px] font-semibold text-[#0E9F5A] hover:bg-[#E6FCF1]"
            >
              <span>Բացել Google Maps-ում</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <div className="space-y-2.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#1A2433]">Կարգավիճակ</span>
            <StatusPill tone={getOrderStatusTone(status)}>
              {getOrderStatusLabel(status)}
            </StatusPill>
          </div>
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
      </div>

      {showTimeframeEditor && (
        <div className="space-y-2.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] p-3.5 text-xs">
          <label className={ADMIN_LABEL_CLASS}>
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
    </>
  )
}
