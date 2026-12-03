import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Package,
  ShoppingBag,
  Users,
} from 'lucide-react'
import {
  CategoryDonutChart,
  GradientKpiCard,
  SmoothAreaChart,
} from '~/components/admin/AdminCharts'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { StatusPill, formatAdminDate } from '~/components/admin/AdminUi'
import {
  OrderDetailModal,
  getOrderStatusTone,
} from '~/components/admin/OrderDetailModal'
import { getOrderStatusLabel, isActiveOrderStatus } from '~/constants/orders'
import { useAdminAuth, useAdminLive } from '~/context/AdminAuthContext'
import { getProductImageUrl } from '~/lib/media'
import {
  getDashboardAnalytics,
  type AdminOrder,
  type DashboardAnalyticsResponse,
} from '~/services/adminApi'
import { formatDram } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

export const Route = createFileRoute('/admin/')({
  component: AdminDashboardPage,
})

type OrderTabFilter = 'all' | 'active' | 'delivered' | 'cancelled'

function AdminDashboardPage() {
  const { refreshBadges } = useAdminAuth()
  const { orderEventVersion } = useAdminLive()
  const [data, setData] = useState<DashboardAnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [orderTab, setOrderTab] = useState<OrderTabFilter>('all')
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const loadData = useCallback(async (silent = false, fresh = false) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    if (!silent) setLoading(true)
    setError(null)
    try {
      const res = await getDashboardAnalytics({ fresh, signal: controller.signal })
      if (controller.signal.aborted) return
      setData(res)
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) return
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Տվյալների բեռնման սխալ')
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [])

  const loadDataRef = useRef(loadData)
  loadDataRef.current = loadData

  useEffect(() => {
    void loadData(false, false)
    return () => abortRef.current?.abort()
  }, [loadData])

  useEffect(() => {
    if (orderEventVersion === 0) return
    void loadDataRef.current(true, true)
  }, [orderEventVersion])

  const filteredRecentOrders = useMemo(() => {
    const list = data?.recentOrders ?? []
    if (orderTab === 'active') {
      return list.filter((o) => isActiveOrderStatus(o.status))
    }
    if (orderTab === 'delivered') {
      return list.filter((o) => o.status === 'DELIVERED')
    }
    if (orderTab === 'cancelled') {
      return list.filter((o) => o.status === 'CANCELLED')
    }
    return list
  }, [data?.recentOrders, orderTab])

  if (error && !data && !loading) {
    return (
      <div className="rounded-[22px] border border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-semibold text-rose-700">{error}</p>
        <button
          type="button"
          onClick={() => void loadData(false)}
          className="mt-3 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] shadow-xs"
        >
          Կրկին փորձել
        </button>
      </div>
    )
  }

  const summary = data?.summary
  const activity = data?.activityData ?? []
  const categoryData = data?.categoryData ?? []

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում է վահանակը...">
      <div className="space-y-6">
        {/* Top Row: 4 Vibrant Gradient KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <GradientKpiCard
          variant="emerald"
          title="Ընդհանուր վաճառք"
          value={formatDram(summary?.totalRevenue ?? 0)}
          icon={<Banknote className="h-6 w-6 text-white" />}
          footerLeft="Այսօրվա վաճառք"
          footerRight={formatDram(summary?.todayRevenue ?? 0)}
        />
        <GradientKpiCard
          variant="blue"
          title="Ընդհանուր պատվերներ"
          value={summary?.totalOrders ?? 0}
          icon={<ShoppingBag className="h-6 w-6 text-white" />}
          rows={[
            { label: 'Ընթացքում', value: summary?.pendingOrders ?? 0 },
            { label: 'Առաքված', value: summary?.deliveredOrders ?? 0 },
          ]}
        />
        <GradientKpiCard
          variant="purple"
          title="Ապրանքներ"
          value={summary?.totalProducts ?? 0}
          icon={<Package className="h-6 w-6 text-white" />}
          rows={[
            { label: 'Ակտիվ', value: summary?.activeProducts ?? 0 },
            { label: 'Քիչ մնացորդ', value: summary?.lowStockProducts ?? 0 },
            { label: 'Սպառված', value: summary?.outOfStockProducts ?? 0 },
          ]}
        />
        <GradientKpiCard
          variant="orange"
          title="Հաճախորդներ"
          value={summary?.totalCustomers ?? 0}
          icon={<Users className="h-6 w-6 text-white" />}
          rows={[
            { label: 'Բաժանորդներ', value: summary?.totalSubscribers ?? 0 },
            { label: 'Հաղորդագրություններ', value: summary?.totalMessages ?? 0 },
            { label: 'Ակցիաներ', value: summary?.activeDeals ?? 0 },
          ]}
        />
      </div>

      {/* Middle Row: Orders List + Smooth Area Chart */}
      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-12">
        <div className="flex flex-col rounded-[22px] border border-[#EEF2F6] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)] xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-5">
            <h2 className="text-lg font-extrabold text-[#1E293B]">Պատվերներ</h2>
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#10B981] hover:text-[#059669]"
            >
              <span>Բոլոր պատվերները</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-3 flex items-center gap-5 border-b border-[#F1F5F9] px-6">
            {[
              { id: 'all' as const, label: 'Բոլորը' },
              { id: 'active' as const, label: 'Ակտիվ' },
              { id: 'delivered' as const, label: 'Առաքված' },
              { id: 'cancelled' as const, label: 'Չեղարկված' },
            ].map((tab) => {
              const active = orderTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOrderTab(tab.id)}
                  className={`border-b-2 pb-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#10B981] font-bold text-[#0F172A]'
                      : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {filteredRecentOrders.length === 0 ? (
            <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F1F5F9] text-[#94A3B8]">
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
              {filteredRecentOrders.map((ord) => (
                <div
                  key={ord.id}
                  onClick={() => setSelectedOrder(ord)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-4 py-3 transition-colors hover:bg-[#F8FAFC]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#0F172A]">
                        {ord.orderNumber}
                      </span>
                      <StatusPill tone={getOrderStatusTone(ord.status)}>
                        {getOrderStatusLabel(ord.status)}
                      </StatusPill>
                    </div>
                    <p className="mt-1 truncate text-xs text-[#64748B]">
                      {ord.customerName} · {ord.deliveryDistrict} ·{' '}
                      {formatAdminDate(ord.createdAt)}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-[#0F172A]">
                    {formatDram(ord.total)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-[22px] border border-[#EEF2F6] bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] xl:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#1E293B]">
                Վաճառքների դինամիկա
              </h2>
              <p className="text-xs text-[#64748B]">Օրական եկամուտ (֏)</p>
            </div>
            <span className="rounded-xl bg-[#F0FDF7] px-3 py-1 text-[11px] font-bold text-[#059669]">
              Վերջին 7 օր
            </span>
          </div>

          <div className="my-auto">
            <SmoothAreaChart data={activity} />
          </div>
        </div>
      </div>

      {/* Bottom Row: Low Stock Products + Category Donut Chart */}
      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-12">
        <div className="flex flex-col rounded-[22px] border border-[#EEF2F6] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)] xl:col-span-7">
          <div className="flex items-center justify-between border-b border-[#F1F5F9] px-6 py-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h2 className="text-base font-extrabold text-[#1E293B]">
                Քիչ մնացորդով ապրանքներ
              </h2>
            </div>
            <Link
              to="/admin/products"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#10B981] hover:text-[#059669]"
            >
              <span>Կառավարել պահեստը</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!data?.lowStockList?.length ? (
            <div className="flex min-h-[200px] flex-1 items-center justify-center p-8 text-center text-xs text-[#64748B]">
              Բոլոր ապրանքների մնացորդը բավարար է
            </div>
          ) : (
            <div className="flex-1 divide-y divide-[#F1F5F9] px-2 py-2">
              {data.lowStockList.map((item) => {
                const thumb = optimizeImageUrl(
                  getProductImageUrl(item.files, 'large') || item.image || '',
                  IMAGE_WIDTHS.thumb,
                )
                return (
                  <div
                    key={item.dbId}
                    className="flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 transition-colors hover:bg-[#F8FAFC]"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <img
                        src={thumb}
                        alt={item.name}
                        width={44}
                        height={44}
                        loading="lazy"
                        decoding="async"
                        className="h-11 w-11 shrink-0 rounded-2xl border border-[#EEF2F6] object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#0F172A]">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          {item.categoryLabel} · {formatDram(item.price)}
                        </p>
                      </div>
                    </div>
                    <StatusPill tone={item.stock <= 0 ? 'rose' : 'amber'}>
                      {item.stock <= 0 ? 'Սպառված է' : `Մնացել է ${item.stock} հատ`}
                    </StatusPill>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-[22px] border border-[#EEF2F6] bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] xl:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#1E293B]">
                Ապրանքներն ըստ բաժինների
              </h2>
              <p className="text-xs text-[#64748B]">Տեսականու բաշխումը կայքում</p>
            </div>
          </div>

          <div className="my-auto">
            <CategoryDonutChart data={categoryData} centerLabel="Ապրանք" />
          </div>
        </div>
      </div>

      <OrderDetailModal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        order={selectedOrder}
        onUpdated={() => {
          void loadData(true, true)
          void refreshBadges({ fresh: true })
        }}
      />
      </div>
    </AdminPageReveal>
  )
}
