import { Link } from '@tanstack/react-router'
import { ArrowRight, ShoppingBag } from 'lucide-react'
import { StatusPill, formatAdminDate } from '~/components/admin/AdminUi'
import { getOrderStatusTone } from '~/components/admin/OrderDetailModal'
import type { OrderTabFilter } from '~/components/admin/dashboardPage/useAdminDashboard'
import { getOrderStatusLabel } from '~/constants/orders'
import type { AdminOrder } from '~/services/adminApi'
import { formatDram } from '~/utils/format'

const ORDER_TABS: Array<{ id: OrderTabFilter; label: string }> = [
  { id: 'all', label: 'Բոլորը' },
  { id: 'active', label: 'Ակտիվ' },
  { id: 'delivered', label: 'Առաքված' },
  { id: 'cancelled', label: 'Չեղարկված' },
]

interface DashboardOrdersPanelProps {
  orderTab: OrderTabFilter
  orders: AdminOrder[]
  onTabChange: (tab: OrderTabFilter) => void
  onSelectOrder: (order: AdminOrder) => void
}

export function DashboardOrdersPanel({
  orderTab,
  orders,
  onTabChange,
  onSelectOrder,
}: DashboardOrdersPanelProps) {
  return (
    <div className="flex flex-col rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)] xl:col-span-7">
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-5">
        <h2 className="text-lg font-extrabold text-[#1E293B]">Պատվերներ</h2>
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-1 text-xs font-bold text-[#10B468] hover:text-[#0E9F5A]"
        >
          <span>Բոլոր պատվերները</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-3 flex items-center gap-5 border-b border-[#F1F5F9] px-6">
        {ORDER_TABS.map((tab) => {
          const active = orderTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`border-b-2 pb-3 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#10B468] font-bold text-[#1A2433]'
                  : 'border-transparent text-[#64748B] hover:text-[#1A2433]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {orders.length === 0 ? (
        <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#94A3B8]">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <p className="mt-3 text-xs font-semibold text-[#475569]">
            Այս բաժնում պատվերներ դեռ չկան
          </p>
          <p className="mt-0.5 text-[11px] text-[#94A3B8]">
            Նոր պատվերները միանգամից կերևան այստեղ
          </p>
        </div>
      ) : (
        <div className="flex-1 divide-y divide-[#F1F5F9] px-2 py-2">
          {orders.map((ord) => (
            <div
              key={ord.id}
              onClick={() => onSelectOrder(ord)}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3 transition-colors hover:bg-[#F8FAFC]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[#1A2433]">
                    {ord.orderNumber}
                  </span>
                  <StatusPill tone={getOrderStatusTone(ord.status)}>
                    {getOrderStatusLabel(ord.status)}
                  </StatusPill>
                </div>
                <p className="mt-1 truncate text-xs text-[#64748B]">
                  {ord.customerName} · {ord.deliveryDistrict} · {formatAdminDate(ord.createdAt)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-extrabold text-[#1A2433]">
                {formatDram(ord.total)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
