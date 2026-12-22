import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  Trash2,
  XCircle,
} from 'lucide-react'
import { StatusPill, formatAdminDate } from '~/components/admin/AdminUi'
import { getOrderStatusTone, getPaymentStatusLabel } from '~/components/admin/OrderDetailModal'
import { OrderItemThumbnail } from '~/components/admin/OrderItemsDrawer'
import { getOrderStatusLabel, getPaymentMethodLabel } from '~/constants/orders'
import type { AdminOrder, OrderStatus } from '~/services/adminApi'
import { formatDram } from '~/utils/format'

interface OrdersTableProps {
  orders: AdminOrder[]
  loading: boolean
  drawerOrderId: number | null
  updatingByOrderId: Record<number, OrderStatus>
  onOpenDrawer: (order: AdminOrder) => void
  onSelectOrder: (order: AdminOrder) => void
  onDeleteOrder: (order: AdminOrder) => void
  onQuickStatusChange: (order: AdminOrder, nextStatus: OrderStatus) => void
}

export function OrdersTable({
  orders,
  loading,
  drawerOrderId,
  updatingByOrderId,
  onOpenDrawer,
  onSelectOrder,
  onDeleteOrder,
  onQuickStatusChange,
}: OrdersTableProps) {
  if (loading) {
    return (
      <div className="flex min-h-[280px] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#10B468]" />
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <div className="p-12 text-center">
        <p className="text-sm font-semibold text-[#475569]">Պատվերներ չեն գտնվել</p>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Երբ հաճախորդները ձևակերպեն պատվեր, դրանք կհայտնվեն այստեղ
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1040px] text-left text-xs">
        <thead className="border-b border-[#F1F5F9] bg-[#F8FAFC] text-[#64748B]">
          <tr>
            <th className="px-5 py-3 font-semibold">Պատվեր</th>
            <th className="px-3 py-3 font-semibold">Հաճախորդ</th>
            <th className="px-3 py-3 font-semibold">Հասցե</th>
            <th className="px-3 py-3 font-semibold">Ապրանքներ</th>
            <th className="px-3 py-3 font-semibold">Գումար</th>
            <th className="px-3 py-3 font-semibold">Կարգավիճակ</th>
            <th className="px-5 py-3 text-right font-semibold">1-սեղմումով կառավարում</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F3F4F6]">
          {orders.map((ord) => {
            const items = Array.isArray(ord.items) ? ord.items : []
            const previewItems = items.slice(0, 3)
            const extraItemsCount = Math.max(0, items.length - previewItems.length)
            const isDrawerOpen = drawerOrderId === ord.id
            const canConfirm = ord.status === 'PENDING_APPROVAL'
            const canCancel = ord.status === 'PENDING_APPROVAL' || ord.status === 'CONFIRMED'

            return (
              <tr
                key={ord.id}
                className={`transition-colors hover:bg-[#FAFAFB] ${
                  isDrawerOpen
                    ? 'bg-[#E6FCF1]/60'
                    : ord.status === 'PENDING_APPROVAL'
                      ? 'bg-[#F3FDF8]/45'
                      : ''
                }`}
              >
                <td className="px-5 py-3.5 align-top">
                  <p className="font-bold text-[#1A2433]">#{ord.orderNumber}</p>
                  <p className="text-[11px] text-[#6B7280]">{formatAdminDate(ord.createdAt)}</p>
                </td>
                <td className="px-3 py-3.5 align-top">
                  <p className="font-semibold text-[#1A2433]">{ord.customerName}</p>
                  <a
                    href={`tel:${ord.phone.replace(/[^\d+]/g, '')}`}
                    className="text-[11px] font-semibold text-[#0E9F5A] hover:underline"
                  >
                    {ord.phone}
                  </a>
                </td>
                <td className="px-3 py-3.5 align-top text-[#4B5563]">
                  <p className="font-medium text-[#1A2433]">{ord.deliveryDistrict}</p>
                  <p className="max-w-[220px] line-clamp-2 text-[11px] text-[#6B7280]">
                    {ord.address}
                  </p>
                </td>
                <td className="px-3 py-3.5 align-top">
                  <button
                    type="button"
                    onClick={() => onOpenDrawer(ord)}
                    className={`group flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-left transition-all ${
                      isDrawerOpen
                        ? 'border-[#10B468] bg-[#E6FCF1] shadow-xs'
                        : 'border-[#E2E8F0] bg-white hover:border-[#10B468]/60 hover:bg-[#F3FDF8]'
                    }`}
                  >
                    {previewItems.length > 0 && (
                      <div className="flex shrink-0 items-center -space-x-2">
                        {previewItems.map((it) => (
                          <div key={it.id} className="rounded-lg ring-2 ring-white">
                            <OrderItemThumbnail
                              item={it}
                              sizeClass="h-8 w-8"
                              iconClass="h-3.5 w-3.5"
                              roundedClass="rounded-lg"
                            />
                          </div>
                        ))}
                        {extraItemsCount > 0 && (
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] text-[10px] font-extrabold text-[#475569] ring-2 ring-white">
                            +{extraItemsCount}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="whitespace-nowrap text-[11.5px] font-bold text-[#1A2433]">
                        {items.length > 0 ? `${items.length} ապրանք` : `${ord.itemCount} հատ`}
                      </p>
                      <p className="whitespace-nowrap text-[10.5px] font-semibold text-[#0E9F5A]">
                        {items.length > 0 ? `ընդ. ${ord.itemCount} հատ · Ցանկ` : 'Բացել ցանկը'}
                      </p>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#10B468]" />
                  </button>
                </td>
                <td className="px-3 py-3.5 align-top whitespace-nowrap">
                  <p className="font-extrabold text-[#1A2433]">{formatDram(ord.total)}</p>
                  <p className="text-[11px] text-[#6B7280]">
                    {getPaymentMethodLabel(ord.paymentMethod)} ·{' '}
                    {getPaymentStatusLabel(ord.paymentStatus)}
                  </p>
                </td>
                <td className="px-3 py-3.5 align-top">
                  <div className="space-y-1">
                    <StatusPill tone={getOrderStatusTone(ord.status)}>
                      {getOrderStatusLabel(ord.status)}
                    </StatusPill>
                    {ord.deliveryTimeframe && (
                      <p className="inline-flex items-center gap-1 rounded-md bg-[#F3FDF8] px-2 py-0.5 text-[11px] font-bold text-[#0E9F5A]">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>{ord.deliveryTimeframe}</span>
                      </p>
                    )}
                  </div>
                </td>
                <td className="px-5 py-3.5 text-right align-top whitespace-nowrap">
                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                    {canConfirm && (
                      <button
                        type="button"
                        disabled={Boolean(updatingByOrderId[ord.id])}
                        onClick={() => onQuickStatusChange(ord, 'CONFIRMED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#10B468] px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#0E9F5A] disabled:opacity-50"
                      >
                        {updatingByOrderId[ord.id] === 'CONFIRMED' ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        <span>Հաստատված</span>
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        disabled={Boolean(updatingByOrderId[ord.id])}
                        onClick={() => onQuickStatusChange(ord, 'CANCELLED')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                      >
                        {updatingByOrderId[ord.id] === 'CANCELLED' ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <XCircle className="h-3 w-3" />
                        )}
                        <span>Չեղարկված</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectOrder(ord)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 font-semibold text-[#0E9F5A] hover:bg-[#F3FDF8]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Դիտել</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteOrder(ord)}
                      className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Ջնջել պատվերը"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
