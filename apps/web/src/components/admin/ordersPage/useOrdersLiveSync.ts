import { useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from 'react'
import { useAdminLive } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import { getAdminOrders, type AdminOrder } from '~/services/adminApi'

interface UseOrdersLiveSyncParams {
  pageSize: number
  page: number
  searchQuery: string
  statusFilter: string
  paymentFilter: string
  deepLinkOrderNumber?: string
  orders: AdminOrder[]
  ordersRef: MutableRefObject<AdminOrder[]>
  loadOrdersRef: MutableRefObject<(silent?: boolean) => Promise<void>>
  setOrders: Dispatch<SetStateAction<AdminOrder[]>>
  setTotal: Dispatch<SetStateAction<number>>
  setSelectedOrder: Dispatch<SetStateAction<AdminOrder | null>>
  setDrawerOrder: Dispatch<SetStateAction<AdminOrder | null>>
}

export function useOrdersLiveSync({
  pageSize,
  page,
  searchQuery,
  statusFilter,
  paymentFilter,
  deepLinkOrderNumber,
  orders,
  ordersRef,
  loadOrdersRef,
  setOrders,
  setTotal,
  setSelectedOrder,
  setDrawerOrder,
}: UseOrdersLiveSyncParams) {
  const { showToast } = useToastActions()
  const { sseConnected, orderEventVersion, lastOrderEvent, markOrdersSeen } = useAdminLive()
  const openedDeepLinkRef = useRef<string | null>(null)
  const handledOrderEventTsRef = useRef<number | null>(null)

  useEffect(() => {
    markOrdersSeen(orders.map((o) => o.id))
  }, [orders, markOrdersSeen])

  useEffect(() => {
    if (orderEventVersion === 0) return
    void loadOrdersRef.current(true)
  }, [orderEventVersion, loadOrdersRef])

  useEffect(() => {
    if (!lastOrderEvent) return
    if (handledOrderEventTsRef.current === lastOrderEvent.ts) return
    const payload = lastOrderEvent.order
    if (!payload) return

    if (lastOrderEvent.event === 'order_deleted') {
      handledOrderEventTsRef.current = lastOrderEvent.ts
      const deletedId = payload.id
      const existed = ordersRef.current.some((o) => o.id === deletedId)
      if (existed) {
        setOrders((prev) => prev.filter((o) => o.id !== deletedId))
        setTotal((t) => Math.max(0, t - 1))
      }
      setSelectedOrder((prev) => (prev?.id === deletedId ? null : prev))
      setDrawerOrder((prev) => (prev?.id === deletedId ? null : prev))
      return
    }

    if (lastOrderEvent.event !== 'order_created' || !('orderNumber' in payload)) return

    const matchesFilter =
      page === 1 &&
      !searchQuery.trim() &&
      (statusFilter === 'all' || statusFilter === payload.status) &&
      (paymentFilter === 'all' || paymentFilter === payload.paymentMethod)

    if (!matchesFilter) return
    handledOrderEventTsRef.current = lastOrderEvent.ts

    const alreadyExists = ordersRef.current.some((o) => o.id === payload.id)
    setOrders((prev) => {
      const exists = prev.some((o) => o.id === payload.id)
      if (exists) {
        return prev.map((o) => (o.id === payload.id ? payload : o))
      }
      return [payload, ...prev].slice(0, pageSize)
    })
    if (!alreadyExists) {
      setTotal((t) => t + 1)
    }
  }, [
    lastOrderEvent,
    page,
    pageSize,
    searchQuery,
    statusFilter,
    paymentFilter,
    ordersRef,
    setOrders,
    setTotal,
    setSelectedOrder,
    setDrawerOrder,
  ])

  useEffect(() => {
    if (sseConnected) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadOrdersRef.current(true)
      }
    }, 10_000)
    return () => window.clearInterval(timer)
  }, [sseConnected, loadOrdersRef])

  useEffect(() => {
    if (!deepLinkOrderNumber) {
      openedDeepLinkRef.current = null
      return
    }
    if (openedDeepLinkRef.current === deepLinkOrderNumber) return
    openedDeepLinkRef.current = deepLinkOrderNumber

    const normalized = deepLinkOrderNumber.toUpperCase()
    const inCurrentList = ordersRef.current.find((o) => o.orderNumber.toUpperCase() === normalized)
    if (inCurrentList) {
      setSelectedOrder(inCurrentList)
      return
    }

    const controller = new AbortController()
    void (async () => {
      try {
        const res = await getAdminOrders({
          page: 1,
          limit: 10,
          q: deepLinkOrderNumber,
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        const match =
          res.orders.find((o) => o.orderNumber.toUpperCase() === normalized) ?? res.orders[0]
        if (match) {
          setSelectedOrder(match)
        } else {
          showToast(`Պատվեր #${deepLinkOrderNumber} չի գտնվել`, 'Սխալ')
        }
      } catch {
        // Ignore deep-link lookup failure
      }
    })()

    return () => {
      controller.abort()
      // Reset ref on cleanup so StrictMode remounts can re-run the deep-link lookup.
      if (openedDeepLinkRef.current === deepLinkOrderNumber) openedDeepLinkRef.current = null
    }
  }, [deepLinkOrderNumber, ordersRef, setSelectedOrder, showToast])

  return { sseConnected }
}
