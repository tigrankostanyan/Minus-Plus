import { useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Loader2,
  Trash2,
  XCircle,
} from 'lucide-react'
import { StatusPill } from '~/components/admin/AdminUi'
import { getOrderStatusTone, getPaymentStatusLabel } from '~/components/admin/OrderDetailModal'
import { OrderItemThumbnail } from '~/components/admin/orderItems/OrderItemThumbnail'
import { getPaymentMethodLabel } from '~/constants/orders'
import type { AdminOrder, OrderStatus } from '~/services/adminApi'
import { stripRedundantDistrictPrefix } from '~/utils/deliveryZones'
import { formatDram } from '~/utils/format'

interface OrdersMobileListProps {
  orders: AdminOrder[]
  shortStatusLabels: Record<OrderStatus, string>
  formatDate: (iso?: string | null) => string
  selectedOrderId: number | null
  updatingByOrderId: Record<number, OrderStatus>
  onSelectOrder: (order: AdminOrder) => void
  onDeleteOrder: (order: AdminOrder) => void
  onQuickStatusChange: (order: AdminOrder, nextStatus: OrderStatus) => void
}

export function OrdersMobileList({
  orders,
  shortStatusLabels,
  formatDate,
  selectedOrderId,
  updatingByOrderId,
  onSelectOrder,
  onDeleteOrder,
  onQuickStatusChange,
}: OrdersMobileListProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null)

  return (
    <div className="divide-y divide-[#E5E7EB]">
      {orders.map((ord) => {
        const items = Array.isArray(ord.items) ? ord.items : []
        const previewItems = items.slice(0, 4)
        const extraItemsCount = Math.max(0, items.length - previewItems.length)
        const isSelected = selectedOrderId === ord.id
        const isExpanded = expandedId === ord.id
        const canConfirm = ord.status === 'PENDING_APPROVAL'
        const canCancel = ord.status === 'PENDING_APPROVAL' || ord.status === 'CONFIRMED'
        const streetAddress = ord.deliveryDistrict
          ? stripRedundantDistrictPrefix(ord.address, ord.deliveryDistrict)
          : ord.address

        return (
          <article
            key={ord.id}
            className={`min-w-0 space-y-2.5 p-3.5 transition-colors ${
              isSelected
                ? 'bg-[#E6FCF1]/55'
                : ord.status === 'PENDING_APPROVAL'
                  ? 'bg-[#FFFBEB]/40'
                  : 'bg-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelectOrder(ord)}
                className="min-w-0 text-left text-sm font-extrabold text-[#1A2433] transition-colors hover:text-[#0E9F5A]"
              >
                #{ord.orderNumber}
              </button>
              <StatusPill tone={getOrderStatusTone(ord.status)}>
                {shortStatusLabels[ord.status] ?? ord.status}
              </StatusPill>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
              <p className="text-sm font-extrabold tabular-nums text-[#1A2433]">
                {formatDram(ord.total)}
              </p>
              <p className="min-w-0 truncate text-[11px] text-[#64748B]">
                {getPaymentMethodLabel(ord.paymentMethod)} ·{' '}
                {getPaymentStatusLabel(ord.paymentStatus)}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
              <span className="min-w-0 truncate font-semibold text-[#1A2433]">
                {ord.customerName}
              </span>
              <a
                href={`tel:${ord.phone.replace(/[^\d+]/g, '')}`}
                className="shrink-0 whitespace-nowrap text-[11px] font-semibold text-[#0E9F5A] hover:underline"
              >
                {ord.phone}
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
              <span className="min-w-0 truncate">
                {items.length > 0 ? `${items.length} ապրանք · ընդ․ ${ord.itemCount} հատ` : `${ord.itemCount} հատ`}
                {ord.deliveryDistrict ? ` · ${ord.deliveryDistrict}` : ''}
              </span>
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => setExpandedId((prev) => (prev === ord.id ? null : ord.id))}
                className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#1A2433]"
              >
                <span>{isExpanded ? 'Թաքցնել' : 'Մանրամասներ'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isExpanded ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {isExpanded && (
              <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-[11.5px] text-[#475569]">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-[#64748B]">Ամսաթիվ</span>
                  <span className="font-semibold tabular-nums text-[#1A2433]">
                    {formatDate(ord.createdAt)}
                  </span>
                </div>
                {(ord.deliveryDistrict || streetAddress) && (
                  <div className="space-y-0.5">
                    <span className="block text-[#64748B]">Հասցե</span>
                    <p className="break-words font-semibold text-[#1A2433]">
                      {[ord.deliveryDistrict, streetAddress].filter(Boolean).join(', ')}
                    </p>
                  </div>
                )}
                {ord.deliveryTimeframe && ord.status !== 'CANCELLED' && (
                  <p className="inline-flex items-center gap-1 rounded-md bg-[#E6FCF1] px-2 py-0.5 text-[11px] font-bold text-[#0E9F5A]">
                    <Clock className="h-3 w-3 shrink-0" />
                    <span>{ord.deliveryTimeframe}</span>
                  </p>
                )}
                {previewItems.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {previewItems.map((it) => (
                      <OrderItemThumbnail
                        key={it.id}
                        item={it}
                        sizeClass="h-9 w-9"
                        iconClass="h-4 w-4"
                        roundedClass="rounded-lg"
                      />
                    ))}
                    {extraItemsCount > 0 && (
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[10.5px] font-extrabold text-[#475569]">
                        +{extraItemsCount}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onSelectOrder(ord)}
                className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11.5px] font-bold text-[#1A2433] transition-colors hover:border-[#10B468] hover:text-[#0E9F5A]"
              >
                <span>Բացել</span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
              </button>
              {canConfirm && (
                <button
                  type="button"
                  disabled={Boolean(updatingByOrderId[ord.id])}
                  onClick={() => onQuickStatusChange(ord, 'CONFIRMED')}
                  className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-[#10B468] px-2.5 py-1.5 text-[11.5px] font-bold text-white transition-colors hover:bg-[#0E9F5A] disabled:opacity-50"
                >
                  {updatingByOrderId[ord.id] === 'CONFIRMED' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>Հաստատել</span>
                </button>
              )}
              {canCancel && (
                <button
                  type="button"
                  disabled={Boolean(updatingByOrderId[ord.id])}
                  onClick={() => onQuickStatusChange(ord, 'CANCELLED')}
                  className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11.5px] font-bold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                >
                  {updatingByOrderId[ord.id] === 'CANCELLED' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>Չեղարկել</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onDeleteOrder(ord)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#64748B] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                aria-label="Ջնջել պատվերը"
                title="Ջնջել պատվերը"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </article>
        )
      })}
    </div>
  )
}
