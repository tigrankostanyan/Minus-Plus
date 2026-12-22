import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isActiveOrderStatus } from '~/constants/orders'
import { useAdminAuth, useAdminLive } from '~/context/AdminAuthContext'
import {
  getDashboardAnalytics,
  type AdminOrder,
  type DashboardAnalyticsResponse,
} from '~/services/adminApi'

export type OrderTabFilter = 'all' | 'active' | 'delivered' | 'cancelled'

export function useAdminDashboard() {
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

  const handleOrderUpdated = useCallback(() => {
    void loadData(true, true)
    void refreshBadges({ fresh: true })
  }, [loadData, refreshBadges])

  return {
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
  }
}
