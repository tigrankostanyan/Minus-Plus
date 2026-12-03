import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Eye,
  MapPin,
  Package,
  Phone,
  ShoppingBag,
  User,
  X,
  ZoomIn,
} from 'lucide-react'
import { getOrderStatusLabel, getPaymentMethodLabel } from '~/constants/orders'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import { getProductImageUrl } from '~/lib/media'
import type { AdminOrder, AdminOrderItem } from '~/services/adminApi'
import { formatDram } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { StatusPill, formatAdminDate } from './AdminUi'
import { getOrderStatusTone, getPaymentStatusLabel } from './OrderDetailModal'

export function resolveOrderItemImageUrl(
  item: AdminOrderItem,
  size: 'thumb' | 'large' = 'thumb',
): string | null {
  const fromFiles = getProductImageUrl(item.product?.files, 'large')
  const raw = fromFiles || item.productImage || item.product?.image || ''
  if (!raw.trim()) return null
  return size === 'large'
    ? optimizeImageUrl(raw, IMAGE_WIDTHS.gallery)
    : optimizeImageUrl(raw, IMAGE_WIDTHS.thumb)
}

export function OrderItemThumbnail({
  item,
  sizeClass = 'h-10 w-10',
  iconClass = 'h-4 w-4',
  roundedClass = 'rounded-xl',
  onClick,
}: {
  item: AdminOrderItem
  sizeClass?: string
  iconClass?: string
  roundedClass?: string
  onClick?: () => void
}) {
  const [failed, setFailed] = useState(false)
  const src = resolveOrderItemImageUrl(item, 'thumb')

  useEffect(() => {
    setFailed(false)
  }, [src])

  const content =
    src && !failed ? (
      <img
        src={src}
        alt={item.productName}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    ) : (
      <Package className={`${iconClass} text-[#94A3B8]`} />
    )

  if (onClick && src && !failed) {
    return (
      <button
        type="button"
        onClick={onClick}
        title="Մեծացնել նկարը"
        className={`group relative flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden ${roundedClass} border border-[#E2E8F0] bg-[#F8FAFC] transition-all hover:border-[#10B981]`}
      >
        {content}
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-all group-hover:bg-black/30 group-hover:opacity-100">
          <ZoomIn className="h-4 w-4" />
        </span>
      </button>
    )
  }

  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden ${roundedClass} border border-[#E2E8F0] bg-[#F8FAFC]`}
    >
      {content}
    </div>
  )
}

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
            ? 'bg-[#0F172A]/35 opacity-100 backdrop-blur-[2px]'
            : 'bg-[#0F172A]/0 opacity-0 backdrop-blur-none'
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
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#F1F5F9] px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-[#0F172A]">
                Պատվեր #{activeOrder.orderNumber}
              </h2>
              <StatusPill tone={getOrderStatusTone(activeOrder.status)}>
                {getOrderStatusLabel(activeOrder.status)}
              </StatusPill>
            </div>
            <p className="text-[11.5px] text-[#64748B]">
              {formatAdminDate(activeOrder.createdAt)} ·{' '}
              {getPaymentMethodLabel(activeOrder.paymentMethod)} (
              {getPaymentStatusLabel(activeOrder.paymentStatus)})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Փակել ցանկը"
            className="rounded-xl p-2 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Customer quick strip */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[#F1F5F9] bg-[#F8FAFC] px-5 py-2.5 text-xs text-[#475569]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
            <User className="h-3.5 w-3.5 text-[#10B981]" />
            {activeOrder.customerName}
          </span>
          <a
            href={`tel:${activeOrder.phone.replace(/[^\d+]/g, '')}`}
            className="inline-flex items-center gap-1 font-semibold text-[#18754B] hover:underline"
          >
            <Phone className="h-3.5 w-3.5 text-[#10B981]" />
            {activeOrder.phone}
          </a>
          <span className="inline-flex min-w-0 items-center gap-1 text-[11.5px] text-[#64748B]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
            <span className="truncate">
              {activeOrder.deliveryDistrict}, {activeOrder.address}
            </span>
          </span>
        </div>

        {/* Section title */}
        <div className="flex items-center justify-between border-b border-[#F1F5F9] px-5 py-2.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0F172A]">
            <ShoppingBag className="h-4 w-4 text-[#10B981]" />
            <span>Ապրանքների ցանկ</span>
          </div>
          <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#18754B]">
            {items.length} տեսակ · {totalQty} հատ
          </span>
        </div>

        {/* Scrollable items list */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E2E8F0] py-12 text-center">
              <Package className="h-8 w-8 text-[#CBD5E1]" />
              <p className="mt-2 text-xs font-semibold text-[#64748B]">
                Այս պատվերում ապրանքներ չեն գտնվել
              </p>
            </div>
          ) : (
            items.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-start gap-3.5 rounded-2xl border border-[#EEF2F6] bg-white p-3 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-colors hover:border-[#D1FAE5]"
              >
                <OrderItemThumbnail
                  item={item}
                  sizeClass="h-20 w-20"
                  iconClass="h-7 w-7"
                  roundedClass="rounded-xl"
                  onClick={() => setZoomedItem(item)}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] leading-snug font-bold text-[#0F172A]">
                      <span className="mr-1.5 text-[11px] font-semibold text-[#94A3B8]">
                        {idx + 1}.
                      </span>
                      {item.productName}
                    </p>
                    <span className="shrink-0 rounded-lg bg-[#ECFDF5] px-2 py-0.5 text-xs font-extrabold text-[#18754B]">
                      ×{item.quantity}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
                    {item.selectedPack && (
                      <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-semibold text-[#334155]">
                        {item.selectedPack}
                      </span>
                    )}
                    {item.productSku && (
                      <span className="font-mono text-[10.5px] text-[#94A3B8]">
                        SKU: {item.productSku}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-[#F8FAFC] pt-2">
                    <span className="text-[11px] text-[#64748B]">
                      {formatDram(item.unitPrice)} × {item.quantity}
                    </span>
                    <span className="text-sm font-extrabold text-[#0F172A]">
                      {formatDram(item.lineTotal)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
          <div className="mb-3 space-y-1 text-xs">
            <div className="flex justify-between text-[#64748B]">
              <span>Ապրանքներ՝</span>
              <span className="font-semibold text-[#334155]">
                {formatDram(activeOrder.subtotal)}
              </span>
            </div>
            {activeOrder.discountAmount > 0 && (
              <div className="flex justify-between text-[#18754B]">
                <span>Զեղչ՝</span>
                <span className="font-semibold">-{formatDram(activeOrder.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#64748B]">
              <span>Առաքում՝</span>
              <span className="font-semibold text-[#334155]">
                {activeOrder.deliveryFee > 0 ? formatDram(activeOrder.deliveryFee) : 'Անվճար'}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#E2E8F0] pt-2 text-sm font-extrabold text-[#0F172A]">
              <span>Ընդամենը՝</span>
              <span className="text-[#18754B]">{formatDram(activeOrder.total)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenFullDetails(activeOrder)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#3BB77E] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#249360]"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Ամբողջական տվյալներ և կառավարում</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#F1F5F9]"
            >
              Փակել
            </button>
          </div>
        </div>
      </aside>

      {/* Lightbox for zoomed product photo */}
      {zoomedItem && zoomedUrl && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#0F172A]/75 p-4 backdrop-blur-xs"
          onClick={() => setZoomedItem(null)}
        >
          <div
            className="relative max-w-lg overflow-hidden rounded-2xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedItem(null)}
              aria-label="Փակել նկարը"
              className="absolute top-3 right-3 rounded-full bg-white/90 p-1.5 text-[#475569] shadow hover:bg-white hover:text-[#0F172A]"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={zoomedUrl}
              alt={zoomedItem.productName}
              className="max-h-[70vh] w-full rounded-xl bg-[#F8FAFC] object-contain"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-sm font-bold text-[#0F172A]">{zoomedItem.productName}</p>
              <span className="shrink-0 rounded-lg bg-[#ECFDF5] px-2.5 py-1 text-xs font-extrabold text-[#18754B]">
                ×{zoomedItem.quantity}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}
