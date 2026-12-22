import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { Bell, Mail, Trash2, X } from 'lucide-react'
import { AdminNotificationsIntegrationCard } from '~/components/admin/AdminNotificationsIntegrationCard'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { ConfirmDialog, StatusPill, formatAdminDate } from '~/components/admin/AdminUi'
import { getOrderStatusTone } from '~/components/admin/OrderDetailModal'
import { getOrderStatusLabel } from '~/constants/orders'
import { useAdminAuth, useAdminLive } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import {
  deleteContactMessage,
  getAdminOrders,
  getContactMessages,
  type AdminOrder,
  type ContactMessageItem,
} from '~/services/adminApi'
import { formatDram } from '~/utils/format'

export const Route = createFileRoute('/admin/notifications')({
  component: AdminNotificationsPage,
})

function AdminNotificationsPage() {
  const navigate = useNavigate()
  const { showToast } = useToastActions()
  const { refreshBadges } = useAdminAuth()
  const {
    orderEventVersion,
    dismissedNotificationOrderIds,
    markNotificationsSeen,
    dismissNotificationOrder,
    dismissAllNotificationOrders,
  } = useAdminLive()

  const [tab, setTab] = useState<'feed' | 'integrations'>('feed')
  const [loading, setLoading] = useState(true)
  const [activeOrders, setActiveOrders] = useState<AdminOrder[]>([])
  const [messages, setMessages] = useState<ContactMessageItem[]>([])
  const [deleteMessageTarget, setDeleteMessageTarget] = useState<ContactMessageItem | null>(null)
  const [deletingMessage, setDeletingMessage] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const fetchActiveOrders = useCallback(async (signal: AbortSignal) => {
    const [pending, confirmed] = await Promise.all([
      getAdminOrders({ page: 1, limit: 50, status: 'PENDING_APPROVAL', signal }),
      getAdminOrders({ page: 1, limit: 50, status: 'CONFIRMED', signal }),
    ])
    const byId = new Map<number, AdminOrder>()
    for (const o of [...pending.orders, ...confirmed.orders]) {
      byId.set(o.id, o)
    }
    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  }, [])

  const loadAll = useCallback(
    async (silent = false, ordersOnly = false) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      if (!silent) setLoading(true)
      try {
        if (ordersOnly) {
          const orders = await fetchActiveOrders(controller.signal)
          if (controller.signal.aborted) return
          setActiveOrders(orders)
        } else {
          const [orders, msgs] = await Promise.all([
            fetchActiveOrders(controller.signal),
            getContactMessages(controller.signal),
          ])
          if (controller.signal.aborted) return
          setActiveOrders(orders)
          setMessages(msgs)
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) return
        if (!silent) {
          showToast(err instanceof Error ? err.message : 'Բեռնման սխալ', 'Սխալ')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    },
    [fetchActiveOrders, showToast],
  )

  const loadAllRef = useRef(loadAll)
  loadAllRef.current = loadAll

  useEffect(() => {
    void loadAll(false, false)
    return () => abortRef.current?.abort()
  }, [loadAll])

  useEffect(() => {
    if (orderEventVersion === 0) return
    void loadAllRef.current(true, true)
  }, [orderEventVersion])

  const visibleOrders = useMemo(() => {
    const dismissedSet = new Set(dismissedNotificationOrderIds)
    return activeOrders.filter((o) => !dismissedSet.has(o.id))
  }, [activeOrders, dismissedNotificationOrderIds])

  useEffect(() => {
    markNotificationsSeen(activeOrders.map((o) => o.id))
  }, [activeOrders, markNotificationsSeen])

  const handleConfirmDeleteMessage = async () => {
    if (!deleteMessageTarget || deletingMessage) return
    setDeletingMessage(true)
    try {
      await deleteContactMessage(deleteMessageTarget.id)
      setMessages((prev) => prev.filter((m) => m.id !== deleteMessageTarget.id))
      setDeleteMessageTarget(null)
      showToast('Հաղորդագրությունը ջնջվեց')
      void refreshBadges()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Սխալ', 'Սխալ')
    } finally {
      setDeletingMessage(false)
    }
  }

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում են ծանուցումները...">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-6 border-b border-[#E5E7EB] px-1">
          {[
            { id: 'feed' as const, label: 'Ծանուցումներ և հաղորդագրություններ' },
            { id: 'integrations' as const, label: 'Telegram / WhatsApp' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`border-b-2 pb-3 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'border-[#10B468] font-bold text-[#1A2433]'
                  : 'border-transparent text-[#64748B] hover:text-[#1A2433]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'integrations' ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
            <AdminNotificationsIntegrationCard />
          </div>
        ) : (
          <>
      <div className="flex flex-col rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] px-6 py-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#10B468]" />
            <h2 className="text-base font-extrabold text-[#1E293B]">
              Ակտիվ պատվերներ ({visibleOrders.length})
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {visibleOrders.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  dismissAllNotificationOrders(visibleOrders.map((o) => o.id))
                  showToast('Ծանուցումները մաքրվեցին')
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#64748B] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Մաքրել բոլորը</span>
              </button>
            )}
            <Link to="/admin/orders" className="text-xs font-bold text-[#10B468] hover:underline">
              Կառավարել
            </Link>
          </div>
        </div>
        {visibleOrders.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-8 text-center text-xs text-[#64748B]">
            Նոր ծանուցումներ չկան
          </div>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {visibleOrders.map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between gap-3 px-6 py-3.5 text-xs transition-colors hover:bg-[#F8FAFC]"
              >
                <button
                  type="button"
                  onClick={() =>
                    void navigate({ to: '/admin/orders', search: { order: o.orderNumber } })
                  }
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#1A2433]">{o.orderNumber}</span>
                    <StatusPill tone={getOrderStatusTone(o.status)}>
                      {getOrderStatusLabel(o.status)}
                    </StatusPill>
                  </div>
                  <p className="mt-1 text-[#64748B]">
                    {o.customerName} · {o.phone} · {formatAdminDate(o.createdAt)}
                  </p>
                </button>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-extrabold text-[#1A2433]">
                    {formatDram(o.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => dismissNotificationOrder(o.id)}
                    aria-label="Մաքրել ծանուցումը"
                    title="Մաքրել"
                    className="rounded-lg p-1.5 text-[#94A3B8] transition-colors hover:bg-rose-50 hover:text-rose-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-2 border-b border-[#F1F5F9] px-6 py-4">
          <Mail className="h-4 w-4 text-[#10B468]" />
          <h2 className="text-base font-extrabold text-[#1E293B]">
            Հաճախորդների հաղորդագրությունները ({messages.length})
          </h2>
        </div>
        {messages.length === 0 ? (
          <p className="p-8 text-center text-xs text-[#6B7280]">
            Նոր հաղորդագրություններ չկան
          </p>
        ) : (
          <div className="divide-y divide-[#F3F4F6]">
            {messages.map((m) => (
              <div key={m.id} className="flex items-start justify-between gap-4 px-5 py-4 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#1A2433]">
                      {m.name} {m.lastname || ''}
                    </span>
                    <span className="text-[#6B7280]">{m.phone}</span>
                    <span className="text-[#6B7280]">· {m.email}</span>
                    <span className="text-[11px] text-[#9CA3AF]">
                      {formatAdminDate(m.createdAt)}
                    </span>
                  </div>
                  {m.subject && (
                    <p className="font-semibold text-[#374151]">{m.subject}</p>
                  )}
                  <p className="leading-relaxed text-[#4B5563]">{m.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteMessageTarget(m)}
                  className="shrink-0 rounded-lg p-1.5 text-[#9CA3AF] hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Ջնջել հաղորդագրությունը"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteMessageTarget)}
        onClose={() => !deletingMessage && setDeleteMessageTarget(null)}
        onConfirm={() => void handleConfirmDeleteMessage()}
        loading={deletingMessage}
        title="Ջնջել հաղորդագրությունը"
        description={
          deleteMessageTarget
            ? `Հեռացնե՞լ ${deleteMessageTarget.name}-ի ուղարկած հաղորդագրությունը։`
            : ''
        }
        confirmLabel="Ջնջել"
      />
          </>
        )}
      </div>
    </AdminPageReveal>
  )
}
