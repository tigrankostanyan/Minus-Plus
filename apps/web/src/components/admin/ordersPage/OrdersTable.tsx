import { CheckCircle2, ChevronRight, Clock, Loader2, Trash2, XCircle } from 'lucide-react'
import { StatusPill } from '~/components/admin/AdminUi'
import { getOrderStatusTone, getPaymentStatusLabel } from '~/components/admin/OrderDetailModal'
import { OrderItemThumbnail } from '~/components/admin/orderItems/OrderItemThumbnail'
import { getPaymentMethodLabel } from '~/constants/orders'
import type { AdminOrder, OrderStatus } from '~/services/adminApi'
import { stripRedundantDistrictPrefix } from '~/utils/deliveryZones'
import { formatDram } from '~/utils/format'
import { OrdersMobileList } from './OrdersMobileList'

const SHORT_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_APPROVAL: 'Սպասում է',
  CONFIRMED: 'Հաստատված',
  OUT_FOR_DELIVERY: 'Ճանապարհին',
  DELIVERED: 'Առաքված',
  CANCELLED: 'Չեղարկված',
}

function formatCompactOrderDate(iso?: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return String(iso).slice(0, 16)
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const yyyy = date.getFullYear()
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  return `${dd}.${mm}.${yyyy} · ${hh}:${min}`
}

interface OrdersTableProps {
  orders: AdminOrder[]
  loading: boolean
  selectedOrderId: number | null
  updatingByOrderId: Record<number, OrderStatus>
  onSelectOrder: (order: AdminOrder) => void
  onDeleteOrder: (order: AdminOrder) => void
  onQuickStatusChange: (order: AdminOrder, nextStatus: OrderStatus) => void
}

export function OrdersTable({
  orders,
  loading,
  selectedOrderId,
  updatingByOrderId,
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
    <>
      <div className="md:hidden">
        <OrdersMobileList
          orders={orders}
          shortStatusLabels={SHORT_STATUS_LABELS}
          formatDate={formatCompactOrderDate}
          selectedOrderId={selectedOrderId}
          updatingByOrderId={updatingByOrderId}
          onSelectOrder={onSelectOrder}
          onDeleteOrder={onDeleteOrder}
          onQuickStatusChange={onQuickStatusChange}
        />
      </div>

      <div className="hidden md:block">
        <p className="hidden items-center justify-end gap-1 border-b border-[#F1F5F9] bg-[#FAFBFB] px-4 py-1.5 text-[11px] font-medium text-[#64748B] md:flex xl:hidden">
          <span>Սահեցրեք հորիզոնական՝ մյուս սյունակները տեսնելու համար</span>
          <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" />
        </p>
        <div
          tabIndex={0}
          role="region"
          aria-label="Պատվերների աղյուսակ"
          className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#10B468]"
        >
      <table className="w-full min-w-[860px] border-collapse text-left text-xs">
        <thead className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[11px] font-bold tracking-wide text-[#64748B]">
          <tr>
            <th className="whitespace-nowrap px-4 py-3">Պատվեր</th>
            <th className="whitespace-nowrap px-3 py-3">Հաճախորդ</th>
            <th className="whitespace-nowrap px-3 py-3">Հասցե</th>
            <th className="whitespace-nowrap px-3 py-3">Ապրանքներ</th>
            <th className="whitespace-nowrap px-3 py-3">Գումար</th>
            <th className="whitespace-nowrap px-3 py-3">Կարգավիճակ</th>
            <th className="whitespace-nowrap px-4 py-3 text-right">Գործողություն</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E5E7EB]">
          {orders.map((ord) => {
            const items = Array.isArray(ord.items) ? ord.items : []
            const previewItems = items.slice(0, 3)
            const extraItemsCount = Math.max(0, items.length - previewItems.length)
            const isSelected = selectedOrderId === ord.id
            const canConfirm = ord.status === 'PENDING_APPROVAL'
            const canCancel = ord.status === 'PENDING_APPROVAL' || ord.status === 'CONFIRMED'

            return (
              <tr
                key={ord.id}
                className={`transition-colors hover:bg-[#F8FAFC] ${
                  isSelected
                    ? 'bg-[#E6FCF1]/55'
                    : ord.status === 'PENDING_APPROVAL'
                      ? 'bg-[#FFFBEB]/40'
                      : 'bg-white'
                }`}
              >
                <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                  <button
                    type="button"
                    onClick={() => onSelectOrder(ord)}
                    className="block text-left font-extrabold text-[#1A2433] transition-colors hover:text-[#0E9F5A]"
                  >
                    #{ord.orderNumber}
                  </button>
                  <p className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">
                    {formatCompactOrderDate(ord.createdAt)}
                  </p>
                </td>

                <td className="px-3 py-3.5 align-middle">
                  <p
                    title={ord.customerName}
                    className="max-w-[140px] truncate font-semibold text-[#1A2433]"
                  >
                    {ord.customerName}
                  </p>
                  <a
                    href={`tel:${ord.phone.replace(/[^\d+]/g, '')}`}
                    className="mt-0.5 inline-block whitespace-nowrap text-[11px] font-semibold text-[#0E9F5A] hover:underline"
                  >
                    {ord.phone}
                  </a>
                </td>

                <td className="px-3 py-3.5 align-middle">
                  {(() => {
                    const streetAddress = ord.deliveryDistrict
                      ? stripRedundantDistrictPrefix(ord.address, ord.deliveryDistrict)
                      : ord.address
                    return (
                      <>
                        <p className="whitespace-nowrap font-semibold text-[#1A2433]">
                          {ord.deliveryDistrict}
                        </p>
                        {streetAddress && (
                          <p
                            title={streetAddress}
                            className="mt-0.5 max-w-[155px] truncate text-[11px] text-[#64748B]"
                          >
                            {streetAddress}
                          </p>
                        )}
                      </>
                    )
                  })()}
                </td>

                <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                  <button
                    type="button"
                    onClick={() => onSelectOrder(ord)}
                    className={`group inline-flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left transition-all ${
                      isSelected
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
                      <p className="text-[11.5px] font-bold text-[#1A2433]">
                        {items.length > 0 ? `${items.length} ապրանք` : `${ord.itemCount} հատ`}
                      </p>
                      <p className="text-[10.5px] font-semibold text-[#0E9F5A]">
                        {items.length > 0 ? `ընդ․ ${ord.itemCount} հատ` : 'Բացել'}
                      </p>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#10B468]" />
                  </button>
                </td>

                <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                  <p className="font-extrabold tabular-nums text-[#1A2433]">
                    {formatDram(ord.total)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    {getPaymentMethodLabel(ord.paymentMethod)} ·{' '}
                    {getPaymentStatusLabel(ord.paymentStatus)}
                  </p>
                </td>

                <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                  <div className="inline-flex flex-col items-start gap-1">
                    <StatusPill tone={getOrderStatusTone(ord.status)}>
                      {SHORT_STATUS_LABELS[ord.status] ?? ord.status}
                    </StatusPill>
                    {ord.deliveryTimeframe && ord.status !== 'CANCELLED' && (
                      <p className="inline-flex items-center gap-1 rounded-md bg-[#F3FDF8] px-2 py-0.5 text-[10.5px] font-bold text-[#0E9F5A]">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>{ord.deliveryTimeframe}</span>
                      </p>
                    )}
                  </div>
                </td>

                <td className="whitespace-nowrap px-4 py-3.5 text-right align-middle">
                  <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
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
                        <span>Հաստատել</span>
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
                        <span>Չեղարկել</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteOrder(ord)}
                      className="rounded-lg p-1.5 text-[#94A3B8] transition-colors hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Ջնջել պատվերը"
                      title="Ջնջել պատվերը"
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
      </div>
    </>
  )
}
