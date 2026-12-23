import { useCallback, useEffect, useRef, useState } from 'react'
import { useOrdersLiveSync } from '~/components/admin/ordersPage/useOrdersLiveSync'
import { getOrderStatusLabel } from '~/constants/orders'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import {
  deleteOrder,
  getAdminOrders,
  getStockReviewItems,
  updateOrderStatus,
  type AdminOrder,
  type OrderStatus,
} from '~/services/adminApi'

const PAGE_SIZE = 15

export function useAdminOrdersPage(deepLinkOrderNumber?: string) {
  const { showToast } = useToastActions()
  const { refreshBadges } = useAdminAuth()

  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('all')
  const [paymentFilter, setPaymentFilter] = useState('all')
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)

  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminOrder | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewCount, setReviewCount] = useState(0)
  const [updatingByOrderId, setUpdatingByOrderId] = useState<Record<number, OrderStatus>>({})

  const abortRef = useRef<AbortController | null>(null)
  const ordersRef = useRef<AdminOrder[]>([])
  ordersRef.current = orders

  useEffect(() => {
    getStockReviewItems({ limit: 1 })
      .then((r) => setReviewCount(r.total))
      .catch(() => {})
  }, [])

  const loadOrders = useCallback(
    async (silent = false) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      if (!silent) setLoading(true)
      try {
        const res = await getAdminOrders({
          page,
          limit: PAGE_SIZE,
          status: statusFilter,
          paymentMethod: paymentFilter,
          q: searchQuery,
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        setOrders(res.orders)
        setTotal(res.total)
        setSelectedOrder((prev) =>
          prev ? (res.orders.find((o) => o.id === prev.id) ?? prev) : null,
        )
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) return
        if (!silent) {
          showToast(
            err instanceof Error ? err.message : 'Չհաջողվեց բեռնել պատվերները',
            'Սխալ',
          )
        }
      } finally {
        // Clear loading on any non-aborted request so silent SSE refetches never leave a stuck spinner.
        if (!controller.signal.aborted) setLoading(false)
      }
    },
    [page, statusFilter, paymentFilter, searchQuery, showToast],
  )

  useEffect(() => {
    const next = searchInput.trim().slice(0, 100)
    if (next === searchQuery) return
    const timer = setTimeout(() => {
      setSearchQuery(next)
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [searchInput, searchQuery])

  const loadOrdersRef = useRef(loadOrders)
  loadOrdersRef.current = loadOrders

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadOrders(false)
    }, 180)
    return () => {
      clearTimeout(timer)
      abortRef.current?.abort()
    }
  }, [loadOrders])

  const { sseConnected } = useOrdersLiveSync({
    pageSize: PAGE_SIZE,
    page,
    statusFilter,
    paymentFilter,
    searchQuery,
    deepLinkOrderNumber,
    orders,
    ordersRef,
    loadOrdersRef,
    setOrders,
    setTotal,
    setSelectedOrder,
  })

  const handleQuickStatusChange = async (order: AdminOrder, nextStatus: OrderStatus) => {
    if (nextStatus === order.status || updatingByOrderId[order.id]) return
    setUpdatingByOrderId((prev) => ({ ...prev, [order.id]: nextStatus }))
    try {
      const updated = await updateOrderStatus(order.id, { status: nextStatus })
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
      setSelectedOrder((prev) => (prev?.id === updated.id ? updated : prev))
      showToast(`#${order.orderNumber}՝ կարգավիճակը փոխվեց «${getOrderStatusLabel(nextStatus)}»`)
      void refreshBadges({ fresh: true })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Սխալ', 'Սխալ')
    } finally {
      setUpdatingByOrderId((prev) => {
        const next = { ...prev }
        delete next[order.id]
        return next
      })
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      await deleteOrder(deleteTarget.id)
      showToast(`Պատվեր #${deleteTarget.orderNumber}-ը ջնջվեց`)
      const deletedId = deleteTarget.id
      const deletedLastOnPage = orders.length === 1 && page > 1
      setDeleteTarget(null)
      setDeleting(false)
      setOrders((prev) => prev.filter((o) => o.id !== deletedId))
      setTotal((prev) => Math.max(0, prev - 1))
      setSelectedOrder((prev) => (prev?.id === deletedId ? null : prev))
      if (deletedLastOnPage) {
        setPage((p) => Math.max(1, p - 1))
      } else {
        await loadOrders()
      }
      void refreshBadges()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Չհաջողվեց ջնջել պատվերը', 'Սխալ')
    } finally {
      setDeleting(false)
    }
  }

  const handleOrderUpdated = (updated: AdminOrder) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
    setSelectedOrder((prev) => (prev?.id === updated.id ? updated : prev))
    void refreshBadges({ fresh: true })
  }

  return {
    orders,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    statusFilter,
    paymentFilter,
    searchInput,
    loading,
    sseConnected,
    selectedOrder,
    deleteTarget,
    deleting,
    reviewOpen,
    reviewCount,
    updatingByOrderId,
    setPage,
    setStatusFilter,
    setPaymentFilter,
    setSearchInput,
    setSelectedOrder,
    setDeleteTarget,
    setReviewOpen,
    setReviewCount,
    handleQuickStatusChange,
    handleConfirmDelete,
    handleOrderUpdated,
  }
}
