import { useEffect, useRef, useState } from 'react'
import { useToastActions } from '~/context/ToastContext'
import {
  updateOrderStatus,
  type AdminOrder,
  type OrderStatus,
  type PaymentStatus,
} from '~/services/adminApi'
import { ADMIN_LABEL_CLASS, ADMIN_TEXTAREA_CLASS } from './AdminFormControls'
import { AdminModal, formatAdminDate } from './AdminUi'
import { OrderDetailItemsAndTotals } from './orderDetail/OrderDetailItemsAndTotals'
import { OrderDetailSummaryCards } from './orderDetail/OrderDetailSummaryCards'

export {
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  getOrderStatusTone,
  getPaymentStatusLabel,
} from './orderDetail/orderStatusHelpers'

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
    // Preserve unsaved edits when SSE/poll refreshes the same open order.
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

  const needsTimeframe = false
  const showTimeframeEditor = status === 'CONFIRMED'

  const handleReloadLatest = () => {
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
  }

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
            className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
          >
            Փակել
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="rounded-lg bg-[#10B468] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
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
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
            <span>Այս պատվերը թարմացվել է սերվերում այլ ադմինի կողմից։ Ձեր մուտքագրած տվյալները պահպանված են։</span>
            <button
              type="button"
              onClick={handleReloadLatest}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
            >
              Բեռնել թարմը
            </button>
          </div>
        )}

        <OrderDetailSummaryCards
          activeOrder={activeOrder}
          status={status}
          paymentStatus={paymentStatus}
          deliveryTimeframe={deliveryTimeframe}
          showTimeframeEditor={showTimeframeEditor}
          needsTimeframe={needsTimeframe}
          onStatusChange={(next) => {
            setStatus(next)
            setError(null)
          }}
          onPaymentStatusChange={setPaymentStatus}
          onDeliveryTimeframeChange={(value) => {
            setDeliveryTimeframe(value)
            if (error) setError(null)
          }}
        />

        <OrderDetailItemsAndTotals order={activeOrder} />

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
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </div>
    </AdminModal>
  )
}
