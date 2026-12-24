import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useToastActions } from '~/context/ToastContext'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import {
  updateOrderStatus,
  type AdminOrder,
  type AdminOrderItem,
  type OrderStatus,
  type PaymentStatus,
} from '~/services/adminApi'
import { OrderItemsDrawerContent } from './orderItems/OrderItemsDrawerContent'
import { resolveOrderItemImageUrl } from './orderItems/OrderItemThumbnail'
import { OrderItemZoomModal } from './orderItems/OrderItemZoomModal'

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
  const [visible, setVisible] = useState(false)
  const [zoomedItem, setZoomedItem] = useState<AdminOrderItem | null>(null)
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
  const isOpen = open && Boolean(order)
  useBodyScrollLock(isOpen || Boolean(displayOrder))

  useEffect(() => {
    if (open && order) {
      setDisplayOrder(order)
      let raf2 = 0
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true))
      })
      return () => {
        cancelAnimationFrame(raf1)
        if (raf2) cancelAnimationFrame(raf2)
      }
    }
    setVisible(false)
    setZoomedItem(null)
    const timer = window.setTimeout(() => {
      setDisplayOrder(null)
    }, 470)
    return () => window.clearTimeout(timer)
  }, [open, order])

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

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomedItem) {
          setZoomedItem(null)
        } else if (!saving) {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, zoomedItem, saving, onClose])

  const activeOrder = order ?? displayOrder
  if (!activeOrder || typeof document === 'undefined') return null

  const items = Array.isArray(activeOrder.items) ? activeOrder.items : []
  const totalQty =
    items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0) || activeOrder.itemCount
  const zoomedUrl = zoomedItem ? resolveOrderItemImageUrl(zoomedItem, 'large') : null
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

  return createPortal(
    <div
      data-lenis-prevent
      className={`fixed inset-0 z-[100] ${visible ? '' : 'pointer-events-none'}`}
    >
      <div
        className={`fixed inset-0 transition-[background-color,backdrop-filter,-webkit-backdrop-filter] duration-[460ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
          visible
            ? 'bg-[#1A2433]/35 backdrop-blur-[2px]'
            : 'bg-[#1A2433]/0 backdrop-blur-[0px]'
        }`}
        onClick={() => {
          if (!saving) onClose()
        }}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Պատվեր #${activeOrder.orderNumber}`}
        className={`fixed inset-y-0 right-0 z-[101] flex h-dvh w-full max-w-[540px] flex-col border-l border-[#E2E8F0] bg-white shadow-[-16px_0_48px_rgba(15,23,42,0.16)] transition-transform duration-[460ms] ease-[cubic-bezier(0.4,0,0.2,1)] will-change-transform ${
          visible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <OrderItemsDrawerContent
          order={activeOrder}
          items={items}
          totalQty={totalQty}
          status={status}
          paymentStatus={paymentStatus}
          deliveryTimeframe={deliveryTimeframe}
          notes={notes}
          saving={saving}
          error={error}
          externallyUpdated={externallyUpdated}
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
          onNotesChange={setNotes}
          onReloadLatest={handleReloadLatest}
          onSave={() => void handleSave()}
          onClose={() => {
            if (!saving) onClose()
          }}
          onZoomItem={setZoomedItem}
        />
      </aside>

      {zoomedItem && zoomedUrl && (
        <OrderItemZoomModal
          item={zoomedItem}
          imageUrl={zoomedUrl}
          onClose={() => setZoomedItem(null)}
        />
      )}
    </div>,
    document.body,
  )
}
