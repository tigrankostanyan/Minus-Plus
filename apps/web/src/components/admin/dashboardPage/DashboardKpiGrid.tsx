import { Banknote, Package, ShoppingBag, Users } from 'lucide-react'
import { GradientKpiCard } from '~/components/admin/AdminCharts'
import type { DashboardAnalyticsResponse } from '~/services/adminApi'
import { formatDram } from '~/utils/format'

interface DashboardKpiGridProps {
  summary: DashboardAnalyticsResponse['summary'] | undefined
}

export function DashboardKpiGrid({ summary }: DashboardKpiGridProps) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
      <GradientKpiCard
        variant="emerald"
        title="Փաստացի եկամուտ"
        value={formatDram(summary?.totalRevenue ?? 0)}
        icon={<Banknote className="h-6 w-6 text-white" />}
        rows={[
          { label: 'Այսօրվա եկամուտ', value: formatDram(summary?.todayRevenue ?? 0) },
          { label: 'Պատվերների արժեք', value: formatDram(summary?.totalOrderValue ?? 0) },
        ]}
      />
      <GradientKpiCard
        variant="blue"
        title="Ընդհանուր պատվերներ"
        value={summary?.totalOrders ?? 0}
        icon={<ShoppingBag className="h-6 w-6 text-white" />}
        rows={[
          { label: 'Ընթացքում', value: summary?.activeOrders ?? 0 },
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
  )
}
