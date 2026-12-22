import { Eye, MapPin, Package, Phone, ShoppingBag, User, X } from 'lucide-react'
import { getOrderStatusLabel, getPaymentMethodLabel } from '~/constants/orders'
import type { AdminOrder, AdminOrderItem } from '~/services/adminApi'
import { formatDram } from '~/utils/format'
import { StatusPill, formatAdminDate } from '../AdminUi'
import { getOrderStatusTone, getPaymentStatusLabel } from '../orderDetail/orderStatusHelpers'
import { OrderItemThumbnail } from './OrderItemThumbnail'

export function OrderItemsDrawerContent({
  order,
  items,
  totalQty,
  onClose,
  onOpenFullDetails,
  onZoomItem,
}: {
  order: AdminOrder
  items: AdminOrderItem[]
  totalQty: number
  onClose: () => void
  onOpenFullDetails: (order: AdminOrder) => void
  onZoomItem: (item: AdminOrderItem) => void
}) {
  return (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-[#F1F5F9] px-5 py-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-extrabold text-[#1A2433]">
              Պատվեր #{order.orderNumber}
            </h2>
            <StatusPill tone={getOrderStatusTone(order.status)}>
              {getOrderStatusLabel(order.status)}
            </StatusPill>
          </div>
          <p className="text-[11.5px] text-[#64748B]">
            {formatAdminDate(order.createdAt)} ·{' '}
            {getPaymentMethodLabel(order.paymentMethod)} (
            {getPaymentStatusLabel(order.paymentStatus)})
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Փակել ցանկը"
          className="rounded-lg p-2 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#1A2433]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[#F1F5F9] bg-[#F8FAFC] px-5 py-2.5 text-xs text-[#475569]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#1A2433]">
          <User className="h-3.5 w-3.5 text-[#10B468]" />
          {order.customerName}
        </span>
        <a
          href={`tel:${order.phone.replace(/[^\d+]/g, '')}`}
          className="inline-flex items-center gap-1 font-semibold text-[#0E9F5A] hover:underline"
        >
          <Phone className="h-3.5 w-3.5 text-[#10B468]" />
          {order.phone}
        </a>
        <span className="inline-flex min-w-0 items-center gap-1 text-[11.5px] text-[#64748B]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#10B468]" />
          <span className="truncate">
            {order.deliveryDistrict}, {order.address}
          </span>
        </span>
      </div>

      <div className="flex items-center justify-between border-b border-[#F1F5F9] px-5 py-2.5">
        <div className="inline-flex items-center gap-2 text-xs font-bold text-[#1A2433]">
          <ShoppingBag className="h-4 w-4 text-[#10B468]" />
          <span>Ապրանքների ցանկ</span>
        </div>
        <span className="rounded-lg bg-[#E6FCF1] px-2.5 py-0.5 text-[11px] font-bold text-[#0E9F5A]">
          {items.length} տեսակ · {totalQty} հատ
        </span>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto px-5 py-4">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] py-12 text-center">
            <Package className="h-8 w-8 text-[#CBD5E1]" />
            <p className="mt-2 text-xs font-semibold text-[#64748B]">
              Այս պատվերում ապրանքներ չեն գտնվել
            </p>
          </div>
        ) : (
          items.map((item, idx) => (
            <div
              key={item.id}
              className="flex items-start gap-3.5 rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-colors hover:border-[#A8EDCC]"
            >
              <OrderItemThumbnail
                item={item}
                sizeClass="h-20 w-20"
                iconClass="h-7 w-7"
                roundedClass="rounded-lg"
                onClick={() => onZoomItem(item)}
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] leading-snug font-bold text-[#1A2433]">
                    <span className="mr-1.5 text-[11px] font-semibold text-[#94A3B8]">
                      {idx + 1}.
                    </span>
                    {item.productName}
                  </p>
                  <span className="shrink-0 rounded-lg bg-[#E6FCF1] px-2 py-0.5 text-xs font-extrabold text-[#0E9F5A]">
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
                  <span className="text-sm font-extrabold text-[#1A2433]">
                    {formatDram(item.lineTotal)}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
        <div className="mb-3 space-y-1 text-xs">
          <div className="flex justify-between text-[#64748B]">
            <span>Ապրանքներ՝</span>
            <span className="font-semibold text-[#334155]">{formatDram(order.subtotal)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-[#0E9F5A]">
              <span>Զեղչ՝</span>
              <span className="font-semibold">-{formatDram(order.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#64748B]">
            <span>Առաքում՝</span>
            <span className="font-semibold text-[#334155]">
              {order.deliveryFee > 0 ? formatDram(order.deliveryFee) : 'Անվճար'}
            </span>
          </div>
          <div className="flex justify-between border-t border-[#E2E8F0] pt-2 text-sm font-extrabold text-[#1A2433]">
            <span>Ընդամենը՝</span>
            <span className="text-[#0E9F5A]">{formatDram(order.total)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenFullDetails(order)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#10B468] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0E9F5A]"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Ամբողջական տվյալներ և կառավարում</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#F1F5F9]"
          >
            Փակել
          </button>
        </div>
      </div>
    </>
  )
}
