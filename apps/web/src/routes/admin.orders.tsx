import { useCallback, useEffect, useRef, useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react'
import { AdminSelect } from '~/components/admin/AdminFormControls'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import {
  AdminPagination,
  ConfirmDialog,
  StatusPill,
  formatAdminDate,
} from '~/components/admin/AdminUi'
import {
  OrderDetailModal,
  getOrderStatusTone,
  getPaymentStatusLabel,
} from '~/components/admin/OrderDetailModal'
import { StockReviewModal } from '~/components/admin/StockReviewModal'
import {
  OrderItemThumbnail,
  OrderItemsDrawer,
} from '~/components/admin/OrderItemsDrawer'
import {
  getOrderStatusLabel,
  getPaymentMethodLabel,
} from '~/constants/orders'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { useAdminAuth, useAdminLive } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import {
  deleteOrder,
  getAdminOrders,
  getStockReviewItems,
  updateOrderStatus,
  type AdminOrder,
  type OrderStatus,
} from '~/services/adminApi'
import { formatDram } from '~/utils/format'
import { SEARCH_MAX_LENGTH, normalizeSearchQuery } from '~/utils/searchValidation'

const PAGE_SIZE = 15

export const Route = createFileRoute('/admin/orders')({
  validateSearch: (search: Record<string, unknown>): { order?: string } => ({
    order: typeof search.order === 'string' && search.order.trim() ? search.order.trim() : undefined,
  }),
  component: AdminOrdersPage,
})

const STATUS_TABS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'Բոլորը' },
  { value: 'PENDING_APPROVAL', label: 'Սպասում է հաստատման' },
  { value: 'CONFIRMED', label: 'Հաստատված' },
  { value: 'CANCELLED', label: 'Չեղարկված' },
]

function AdminOrdersPage() {
  const navigate = useNavigate()
  const { order: deepLinkOrderNumber } = Route.useSearch()
  const { showToast } = useToastActions()
  const { refreshBadges } = useAdminAuth()
  const { sseConnected, orderEventVersion, lastOrderEvent, markOrdersSeen } = useAdminLive()

  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('all')
  const [paymentFilter, setPaymentFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)

  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null)
  const [drawerOrder, setDrawerOrder] = useState<AdminOrder | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminOrder | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewCount, setReviewCount] = useState(0)
  const [updatingByOrderId, setUpdatingByOrderId] = useState<Record<number, OrderStatus>>({})
  const openedDeepLinkRef = useRef<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const handledOrderEventTsRef = useRef<number | null>(null)
  const ordersRef = useRef<AdminOrder[]>([])
  ordersRef.current = orders
  const {
    error: searchError,
    sanitizeChange: sanitizeOrderSearchChange,
    sanitizeBlur: sanitizeOrderSearchBlur,
  } = useSearchValidation({ mode: 'contact' })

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
          q: normalizeSearchQuery(searchQuery, { mode: 'contact' }),
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        setOrders(res.orders)
        setTotal(res.total)
        setSelectedOrder((prev) =>
          prev ? (res.orders.find((o) => o.id === prev.id) ?? prev) : null,
        )
        setDrawerOrder((prev) =>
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
        // Always clear loading for the latest non-aborted request (even if silent)
        // so background SSE refetches can never leave the table stuck on a spinner.
        if (!controller.signal.aborted) setLoading(false)
      }
    },
    [page, statusFilter, paymentFilter, searchQuery, showToast],
  )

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

  useEffect(() => {
    markOrdersSeen(orders.map((o) => o.id))
  }, [orders, markOrdersSeen])

  useEffect(() => {
    if (orderEventVersion === 0) return
    void loadOrdersRef.current(true)
  }, [orderEventVersion])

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
      return [payload, ...prev].slice(0, PAGE_SIZE)
    })
    if (!alreadyExists) {
      setTotal((t) => t + 1)
    }
  }, [lastOrderEvent, page, searchQuery, statusFilter, paymentFilter])

  useEffect(() => {
    if (sseConnected) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadOrdersRef.current(true)
      }
    }, 10_000)
    return () => window.clearInterval(timer)
  }, [sseConnected])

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
      // Allow the lookup to run again if it was interrupted (e.g. React StrictMode remount).
      if (openedDeepLinkRef.current === deepLinkOrderNumber) openedDeepLinkRef.current = null
    }
  }, [deepLinkOrderNumber])

  const handleQuickStatusChange = async (order: AdminOrder, nextStatus: OrderStatus) => {
    if (nextStatus === order.status || updatingByOrderId[order.id]) return
    setUpdatingByOrderId((prev) => ({ ...prev, [order.id]: nextStatus }))
    try {
      const updated = await updateOrderStatus(order.id, { status: nextStatus })
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
      setSelectedOrder((prev) => (prev?.id === updated.id ? updated : prev))
      setDrawerOrder((prev) => (prev?.id === updated.id ? updated : prev))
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
      setDrawerOrder((prev) => (prev?.id === deletedId ? null : prev))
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

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում են պատվերները...">
      <div className="space-y-5">
      <div className="rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 pt-4">
          <div className="flex flex-wrap items-center gap-5">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.value)
                    setPage(1)
                  }}
                  className={`border-b-2 pb-3.5 text-xs font-semibold transition-colors ${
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

          <div className="flex flex-wrap items-center gap-2 pb-3">
            <span
              title={sseConnected ? 'Իրական ժամանակի կապը ակտիվ է' : 'Ավտոմատ թարմացում (polling)...'}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                sseConnected
                  ? 'border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  sseConnected ? 'animate-pulse bg-[#10B468]' : 'bg-amber-500'
                }`}
              />
              <span>{sseConnected ? 'Live' : 'Polling'}</span>
            </span>

            {reviewCount > 0 && (
              <button
                type="button"
                onClick={() => setReviewOpen(true)}
                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
              >
                Ձեռքով ստուգում ({reviewCount})
              </button>
            )}

            <div className="min-w-[175px]">
              <AdminSelect
                size="sm"
                value={paymentFilter}
                ariaLabel="Վճարման տեսակ"
                onChange={(val) => {
                  setPaymentFilter(val)
                  setPage(1)
                }}
                options={[
                  { value: 'all', label: 'Բոլոր վճարումները' },
                  { value: 'cash', label: 'Կանխիկ' },
                  { value: 'card', label: 'Քարտով' },
                ]}
              />
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                id="admin-orders-search"
                name="q"
                type="text"
                maxLength={SEARCH_MAX_LENGTH}
                aria-label="Փնտրել պատվերներ"
                aria-invalid={Boolean(searchError)}
                value={searchQuery}
                onBlur={() => sanitizeOrderSearchBlur(searchQuery, setSearchQuery)}
                onChange={(e) => {
                  sanitizeOrderSearchChange(e.target.value, (val) => {
                    setSearchQuery(val)
                    setPage(1)
                  })
                }}
                placeholder="Համար, անուն, հեռախոս..."
                className={`w-48 rounded-lg border bg-[#F8FAFC] py-2 pr-3 pl-8 text-xs text-[#1E293B] outline-none focus:bg-white sm:w-56 ${
                  searchError
                    ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                    : 'border-[#E2E8F0] focus:border-[#10B468]'
                }`}
              />
              <SearchValidationAlert
                message={searchError}
                className="right-0 left-auto w-max max-w-xs"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-[280px] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#10B468]" />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-[#475569]">Պատվերներ չեն գտնվել</p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Երբ հաճախորդները ձևակերպեն պատվեր, դրանք կհայտնվեն այստեղ
            </p>
          </div>
        ) : (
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
                  const isDrawerOpen = drawerOrder?.id === ord.id
                  const canConfirm = ord.status === 'PENDING_APPROVAL'
                  const canCancel =
                    ord.status === 'PENDING_APPROVAL' || ord.status === 'CONFIRMED'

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
                        <p className="text-[11px] text-[#6B7280]">
                          {formatAdminDate(ord.createdAt)}
                        </p>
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
                          onClick={() => setDrawerOrder(ord)}
                          className={`group flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-left transition-all ${
                            isDrawerOpen
                              ? 'border-[#10B468] bg-[#E6FCF1] shadow-xs'
                              : 'border-[#E2E8F0] bg-white hover:border-[#10B468]/60 hover:bg-[#F3FDF8]'
                          }`}
                        >
                          {previewItems.length > 0 && (
                            <div className="flex shrink-0 items-center -space-x-2">
                              {previewItems.map((it) => (
                                <div
                                  key={it.id}
                                  className="rounded-lg ring-2 ring-white"
                                >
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
                              onClick={() => void handleQuickStatusChange(ord, 'CONFIRMED')}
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
                              onClick={() => void handleQuickStatusChange(ord, 'CANCELLED')}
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
                            onClick={() => setSelectedOrder(ord)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 font-semibold text-[#0E9F5A] hover:bg-[#F3FDF8]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Դիտել</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(ord)}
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
        )}

        <AdminPagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      <OrderItemsDrawer
        order={drawerOrder}
        onClose={() => setDrawerOrder(null)}
        onOpenFullDetails={(ord) => {
          setDrawerOrder(null)
          setSelectedOrder(ord)
        }}
      />

      <OrderDetailModal
        open={Boolean(selectedOrder)}
        onClose={() => {
          setSelectedOrder(null)
          if (deepLinkOrderNumber) {
            void navigate({ to: '/admin/orders', search: {}, replace: true })
          }
        }}
        order={selectedOrder}
        onUpdated={(updated) => {
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
          setSelectedOrder((prev) => (prev?.id === updated.id ? updated : prev))
          setDrawerOrder((prev) => (prev?.id === updated.id ? updated : prev))
          void refreshBadges({ fresh: true })
        }}
      />

      <StockReviewModal open={reviewOpen} onClose={() => setReviewOpen(false)} onChanged={setReviewCount} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Ջնջել պատվերը"
        description={`Վստա՞հ եք, որ ցանկանում եք ջնջել #${deleteTarget?.orderNumber ?? ''} պատվերը։`}
        loading={deleting}
      />
      </div>
    </AdminPageReveal>
  )
}
