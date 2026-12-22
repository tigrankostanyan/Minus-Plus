import { createFileRoute } from '@tanstack/react-router'
import { CategoryDonutChart, SmoothAreaChart } from '~/components/admin/AdminCharts'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { OrderDetailModal } from '~/components/admin/OrderDetailModal'
import { DashboardKpiGrid } from '~/components/admin/dashboardPage/DashboardKpiGrid'
import { DashboardLowStockPanel } from '~/components/admin/dashboardPage/DashboardLowStockPanel'
import { DashboardOrdersPanel } from '~/components/admin/dashboardPage/DashboardOrdersPanel'
import { useAdminDashboard } from '~/components/admin/dashboardPage/useAdminDashboard'

export const Route = createFileRoute('/admin/')({
  component: AdminDashboardPage,
})

function AdminDashboardPage() {
  const {
    data,
    loading,
    error,
    orderTab,
    setOrderTab,
    selectedOrder,
    setSelectedOrder,
    filteredRecentOrders,
    loadData,
    handleOrderUpdated,
  } = useAdminDashboard()

  if (error && !data && !loading) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-semibold text-rose-700">{error}</p>
        <button
          type="button"
          onClick={() => void loadData(false)}
          className="mt-3 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#1A2433] shadow-xs"
        >
          Կրկին փորձել
        </button>
      </div>
    )
  }

  const activity = data?.activityData ?? []
  const categoryData = data?.categoryData ?? []

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում է վահանակը...">
      <div className="space-y-6">
        <DashboardKpiGrid summary={data?.summary} />

        <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-12">
          <DashboardOrdersPanel
            orderTab={orderTab}
            orders={filteredRecentOrders}
            onTabChange={setOrderTab}
            onSelectOrder={setSelectedOrder}
          />

          <div className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] xl:col-span-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#1E293B]">Վաճառքների դինամիկա</h2>
                <p className="text-xs text-[#64748B]">Օրական եկամուտ (֏)</p>
              </div>
              <span className="rounded-lg bg-[#F0FDF7] px-3 py-1 text-[11px] font-bold text-[#0E9F5A]">
                Վերջին 7 օր
              </span>
            </div>

            <div className="my-auto">
              <SmoothAreaChart data={activity} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-12">
          <DashboardLowStockPanel items={data?.lowStockList} />

          <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] xl:col-span-5">
            <div className="mb-5 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#1E293B]">
                  Ապրանքներն ըստ բաժինների
                </h2>
                <p className="text-xs text-[#64748B]">Տեսականու բաշխումը կայքում</p>
              </div>
            </div>

            <CategoryDonutChart data={categoryData} centerLabel="Ապրանք" />
          </div>
        </div>

        <OrderDetailModal
          open={Boolean(selectedOrder)}
          onClose={() => setSelectedOrder(null)}
          order={selectedOrder}
          onUpdated={handleOrderUpdated}
        />
      </div>
    </AdminPageReveal>
  )
}
