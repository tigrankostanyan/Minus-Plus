import { useEffect, useRef, useState } from 'react'
import { Clock, ExternalLink, MapPin, Phone, User } from 'lucide-react'
import {
  DELIVERY_TIMEFRAME_PRESETS,
  ORDER_ALLOWED_TRANSITIONS,
  ORDER_STATUSES,
  formatConfirmedOrderMessage,
  getOrderStatusLabel,
  getPaymentMethodLabel,
} from '~/constants/orders'
import { useToastActions } from '~/context/ToastContext'
import {
  updateOrderStatus,
  type AdminOrder,
  type OrderStatus,
  type PaymentStatus,
} from '~/services/adminApi'
import { formatDram } from '~/utils/format'
import { getSafeMapsUrl } from '~/utils/safeHtml'
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_TEXTAREA_CLASS,
  AdminSelect,
} from './AdminFormControls'
import { AdminModal, StatusPill, formatAdminDate, type PillTone } from './AdminUi'
import { OrderItemThumbnail } from './OrderItemsDrawer'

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

export function OrderDetailModal({
  open,
  onClose,
  order,
  onUpdated,
}: {
  open: boolean
  onClose: () => void
  order: AdminOrder | null
  onUpdated: (updated: AdminOrder) => void
}) {
  const { showToast } = useToastActions()
  const [displayOrder, setDisplayOrder] = useState<AdminOrder | null>(order)
  const [status, setStatus] = useState<OrderStatus>('PENDING_APPROVAL')
  const [deliveryTimeframe, setDeliveryTimeframe] = useState<string>('')
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('pending')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [externallyUpdated, setExternallyUpdated] = useState(false)
  const initializedOrderRef = useRef<{
    id: number
    status: OrderStatus
    paymentStatus: PaymentStatus
    deliveryTimeframe: string
    notes: string
  } | null>(null)

  const orderId = order?.id ?? null

  useEffect(() => {
    if (order) {
      setDisplayOrder(order)
      return
    }
    const timer = window.setTimeout(() => {
      setDisplayOrder(null)
    }, 450)
    return () => window.clearTimeout(timer)
  }, [order])

  useEffect(() => {
    if (!open || !order) {
      initializedOrderRef.current = null
      setExternallyUpdated(false)
      return
    }
    const normalizedPayment: PaymentStatus =
      order.paymentStatus === 'failed' ? 'pending' : order.paymentStatus
    // Only reset form fields when opening or switching to a different order;
    // ignore SSE/poll reference refreshes for the same order so unsaved edits are never wiped.
    if (initializedOrderRef.current?.id === order.id) {
      const init = initializedOrderRef.current
      if (
        init.status !== order.status ||
        init.paymentStatus !== normalizedPayment ||
        init.deliveryTimeframe !== (order.deliveryTimeframe || '') ||
        init.notes !== (order.notes || '')
      ) {
        setExternallyUpdated(true)
      }
      return
    }
    initializedOrderRef.current = {
      id: order.id,
      status: order.status,
      paymentStatus: normalizedPayment,
      deliveryTimeframe: order.deliveryTimeframe || '',
      notes: order.notes || '',
    }
    setStatus(order.status)
    setDeliveryTimeframe(order.deliveryTimeframe || '')
    setPaymentStatus(normalizedPayment)
    setNotes(order.notes || '')
    setError(null)
    setExternallyUpdated(false)
  }, [open, orderId, order])

  const activeOrder = order ?? displayOrder
  if (!activeOrder) return null

  const mapsUrl = getSafeMapsUrl(
    activeOrder.locationMapsUrl,
    activeOrder.locationLat,
    activeOrder.locationLng,
  )

  const needsTimeframe = false
  const showTimeframeEditor = status === 'CONFIRMED'

  const handleSave = async () => {
    if (saving) return
    const cleanTimeframe = deliveryTimeframe.trim()

    setSaving(true)
    setError(null)
    try {
      const updated = await updateOrderStatus(activeOrder.id, {
        status,
        ...(showTimeframeEditor ? { deliveryTimeframe: cleanTimeframe || null } : {}),
        paymentStatus,
        notes: notes.trim() || null,
      })
      showToast(`Պատվեր #${activeOrder.orderNumber}-ը թարմացվեց`)
      onUpdated(updated)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց թարմացնել պատվերը')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={saving}
      title={`Պատվեր #${activeOrder.orderNumber}`}
      subtitle={`Գրանցված է՝ ${formatAdminDate(activeOrder.createdAt)}`}
      maxWidth="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
          >
            Փակել
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="rounded-xl bg-[#3BB77E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#249360] disabled:opacity-60"
          >
            {saving
              ? 'Պահպանվում է...'
              : activeOrder.status === 'PENDING_APPROVAL' && status === 'CONFIRMED'
                ? 'Հաստատել'
                : 'Պահպանել կարգավիճակը'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {externallyUpdated && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
            <span>Այս պատվերը թարմացվել է սերվերում այլ ադմինի կողմից։ Ձեր մուտքագրած տվյալները պահպանված են։</span>
            <button
              type="button"
              onClick={() => {
                const normalizedPayment: PaymentStatus =
                  activeOrder.paymentStatus === 'failed' ? 'pending' : activeOrder.paymentStatus
                setStatus(activeOrder.status)
                setDeliveryTimeframe(activeOrder.deliveryTimeframe || '')
                setPaymentStatus(normalizedPayment)
                setNotes(activeOrder.notes || '')
                initializedOrderRef.current = {
                  id: activeOrder.id,
                  status: activeOrder.status,
                  paymentStatus: normalizedPayment,
                  deliveryTimeframe: activeOrder.deliveryTimeframe || '',
                  notes: activeOrder.notes || '',
                }
                setExternallyUpdated(false)
              }}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
            >
              Բեռնել թարմը
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-[#EFEFF2] bg-[#FAFAFB] p-3.5 text-xs">
            <p className="font-bold text-[#1F2937]">Գնորդի տվյալներ</p>
            <div className="flex items-center gap-2 text-[#4B5563]">
              <User className="h-3.5 w-3.5 shrink-0 text-[#3BB77E]" />
              <span className="font-semibold text-[#1F2937]">{activeOrder.customerName}</span>
            </div>
            <div className="flex items-center gap-2 text-[#4B5563]">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[#3BB77E]" />
              <a
                href={`tel:${activeOrder.phone.replace(/[^\d+]/g, '')}`}
                className="font-semibold text-[#249360] hover:underline"
              >
                {activeOrder.phone}
              </a>
            </div>
            <div className="flex items-start gap-2 text-[#4B5563]">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3BB77E]" />
              <span>
                <strong className="text-[#1F2937]">{activeOrder.deliveryDistrict}</strong> —{' '}
                {activeOrder.address}
              </span>
            </div>
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#249360] hover:bg-[#DEF9EC]"
              >
                <span>Բացել Google Maps-ում</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          <div className="space-y-2.5 rounded-xl border border-[#EFEFF2] bg-[#FAFAFB] p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#1F2937]">Կարգավիճակ</span>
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
                onChange={(val) => {
                  const next = val as OrderStatus
                  setStatus(next)
                  setError(null)
                }}
                ariaLabel="Պատվերի ընթացք"
                options={(() => {
                  const validSet = new Set<OrderStatus>([
                    activeOrder.status,
                    ...(ORDER_ALLOWED_TRANSITIONS[activeOrder.status] ?? []),
                  ])
                  return ORDER_STATUS_OPTIONS.filter((opt) => validSet.has(opt)).map((opt) => ({
                    value: opt,
                    label: getOrderStatusLabel(opt),
                  }))
                })()}
              />
            </div>
            <div>
              <span className="mb-1 block text-[11px] font-semibold text-[#6B7280]">
                Վճարում ({getPaymentMethodLabel(activeOrder.paymentMethod)})
              </span>
              <AdminSelect
                size="sm"
                value={paymentStatus}
                onChange={(val) => setPaymentStatus(val as PaymentStatus)}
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
          <div className="space-y-2.5 rounded-xl border border-[#BCE3C9] bg-[#F3FBF7] p-3.5 text-xs">
            <label className={ADMIN_LABEL_CLASS}>
              <span className="inline-flex items-center gap-1.5 text-[#18754B]">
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
                    onClick={() => {
                      setDeliveryTimeframe(preset)
                      setError(null)
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                      selected
                        ? 'border-[#3BB77E] bg-[#DEF9EC] text-[#18754B]'
                        : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#BCE3C9]'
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
              onChange={(e) => {
                setDeliveryTimeframe(e.target.value)
                if (error) setError(null)
              }}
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

        <div className="overflow-hidden rounded-xl border border-[#EFEFF2]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EFEFF2] bg-[#F9FAFB] text-[#6B7280]">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Ապրանք</th>
                <th className="px-3.5 py-2.5 font-semibold">Փաթեթ</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Գին</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Քանակ</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Գումար</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {(activeOrder.items ?? []).map((item) => (
                <tr key={item.id}>
                  <td className="px-3.5 py-2.5 font-medium text-[#1F2937]">
                    <div className="flex items-center gap-2.5">
                      <OrderItemThumbnail
                        item={item}
                        sizeClass="h-11 w-11"
                        iconClass="h-4 w-4"
                        roundedClass="rounded-lg"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1F2937]">{item.productName}</p>
                        {item.productSku && (
                          <p className="text-[11px] text-[#9CA3AF]">{item.productSku}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 text-[#6B7280]">{item.selectedPack}</td>
                  <td className="px-3.5 py-2.5 text-right text-[#4B5563]">
                    {formatDram(item.unitPrice)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold text-[#1F2937]">
                    {item.quantity}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-bold text-[#1F2937]">
                    {formatDram(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-1.5 rounded-xl border border-[#EFEFF2] bg-[#FAFAFB] p-3.5 text-xs">
          <div className="flex justify-between text-[#4B5563]">
            <span>Ապրանքների արժեք՝</span>
            <span className="font-semibold">{formatDram(activeOrder.subtotal)}</span>
          </div>
          {activeOrder.discountAmount > 0 && (
            <div className="flex justify-between text-[#249360]">
              <span>Զեղչ՝</span>
              <span className="font-semibold">-{formatDram(activeOrder.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#4B5563]">
            <span>Առաքում՝</span>
            <span className="font-semibold">
              {activeOrder.deliveryFee > 0 ? formatDram(activeOrder.deliveryFee) : 'Անվճար'}
            </span>
          </div>
          <div className="flex justify-between border-t border-[#E5E7EB] pt-2 text-sm font-extrabold text-[#1F2937]">
            <span>Ընդամենը՝</span>
            <span className="text-[#249360]">{formatDram(activeOrder.total)}</span>
          </div>
        </div>

        <div>
          <label className={ADMIN_LABEL_CLASS}>Նշում պատվերի վերաբերյալ</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Առաքչի կամ ադմինի նշում..."
            className={ADMIN_TEXTAREA_CLASS}
          />
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </div>
    </AdminModal>
  )
}
