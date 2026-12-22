import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import type { AdminOrder, AdminOrderItem } from '~/services/adminApi'
import { OrderItemsDrawerContent } from './orderItems/OrderItemsDrawerContent'
import { resolveOrderItemImageUrl } from './orderItems/OrderItemThumbnail'
import { OrderItemZoomModal } from './orderItems/OrderItemZoomModal'

export { OrderItemThumbnail, resolveOrderItemImageUrl } from './orderItems/OrderItemThumbnail'

export function OrderItemsDrawer({
  order,
  onClose,
  onOpenFullDetails,
}: {
  order: AdminOrder | null
  onClose: () => void
  onOpenFullDetails: (order: AdminOrder) => void
}) {
  const [displayOrder, setDisplayOrder] = useState<AdminOrder | null>(order)
  const [visible, setVisible] = useState(false)
  const [zoomedItem, setZoomedItem] = useState<AdminOrderItem | null>(null)

  const isOpen = Boolean(order)
  useBodyScrollLock(isOpen || Boolean(displayOrder))

  useEffect(() => {
    if (order) {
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
  }, [order])

  useEffect(() => {
    if (!order) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomedItem) {
          setZoomedItem(null)
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [order, zoomedItem, onClose])

  if (!displayOrder || typeof document === 'undefined') return null

  const activeOrder = order ?? displayOrder
  const items = Array.isArray(activeOrder.items) ? activeOrder.items : []
  const totalQty =
    items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0) || activeOrder.itemCount
  const zoomedUrl = zoomedItem ? resolveOrderItemImageUrl(zoomedItem, 'large') : null

  return createPortal(
    <div
      data-lenis-prevent
      className={`fixed inset-0 z-[100] ${visible ? '' : 'pointer-events-none'}`}
    >
      <div
        className={`fixed inset-0 transition-all duration-[460ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
          visible
            ? 'bg-[#1A2433]/35 opacity-100 backdrop-blur-[2px]'
            : 'bg-[#1A2433]/0 opacity-0 backdrop-blur-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Պատվեր #${activeOrder.orderNumber} ապրանքների ցանկ`}
        className={`fixed inset-y-0 right-0 z-[101] flex h-dvh w-full max-w-[520px] flex-col border-l border-[#E2E8F0] bg-white shadow-[-16px_0_48px_rgba(15,23,42,0.16)] transition-transform duration-[460ms] ease-[cubic-bezier(0.4,0,0.2,1)] will-change-transform ${
          visible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <OrderItemsDrawerContent
          order={activeOrder}
          items={items}
          totalQty={totalQty}
          onClose={onClose}
          onOpenFullDetails={onOpenFullDetails}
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
