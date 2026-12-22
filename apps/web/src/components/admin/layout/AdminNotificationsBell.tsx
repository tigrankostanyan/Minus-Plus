import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Bell, Mail, Trash2, X } from 'lucide-react'
import { StatusPill, formatAdminDate } from '~/components/admin/AdminUi'
import { getOrderStatusTone } from '~/components/admin/OrderDetailModal'
import { getOrderStatusLabel } from '~/constants/orders'
import { useAdminLive } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import { formatDram } from '~/utils/format'

export function AdminNotificationsBell() {
  const navigate = useNavigate()
  const {
    badges,
    recentOrders,
    unreadNotificationsCount,
    dismissedNotificationOrderIds,
    markNotificationsSeen,
    dismissNotificationOrder,
    dismissAllNotificationOrders,
  } = useAdminLive()
  const { showToast } = useToastActions()

  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false)
  const notifContainerRef = useRef<HTMLDivElement>(null)

  const dismissedNotifSet = new Set(dismissedNotificationOrderIds)
  const popoverOrders = recentOrders.filter(
    (o) => o.status !== 'CANCELLED' && !dismissedNotifSet.has(o.id),
  )

  useEffect(() => {
    if (!notifPopoverOpen) return
    markNotificationsSeen(popoverOrders.map((o) => o.id))
  }, [notifPopoverOpen, markNotificationsSeen, popoverOrders.length])

  useEffect(() => {
    if (!notifPopoverOpen) return
    const handlePointerDown = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifPopoverOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifPopoverOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [notifPopoverOpen])

  return (
    <div ref={notifContainerRef} className="relative">
      <button
        type="button"
        onClick={() => setNotifPopoverOpen((prev) => !prev)}
        aria-label="Ծանուցումներ"
        aria-expanded={notifPopoverOpen}
        aria-haspopup="dialog"
        className={`relative flex h-10 w-10 items-center justify-center rounded-lg border bg-white shadow-[0_2px_10px_rgba(15,23,42,0.05)] transition-colors ${
          notifPopoverOpen
            ? 'border-[#10B468] text-[#0E9F5A]'
            : 'border-[#E5E7EB] text-[#475569] hover:text-[#0E9F5A]'
        }`}
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadNotificationsCount > 0 && (
          <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-[#10B468] ring-2 ring-white" />
        )}
      </button>

      {notifPopoverOpen && (
        <div
          role="dialog"
          aria-label="Ծանուցումների պատուհան"
          className="absolute right-0 z-50 mt-2.5 w-[320px] overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] sm:w-[370px]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] px-4 py-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#10B468]" />
              <span className="text-xs font-extrabold text-[#1A2433]">Ծանուցումներ</span>
              {popoverOrders.length > 0 && (
                <span className="rounded-lg bg-[#E6FCF1] px-2 py-0.5 text-[10px] font-bold text-[#0E9F5A]">
                  {popoverOrders.length}
                </span>
              )}
            </div>
            {popoverOrders.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  dismissAllNotificationOrders(popoverOrders.map((o) => o.id))
                  showToast('Ծանուցումները մաքրվեցին')
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#64748B] transition-colors hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3 w-3" />
                <span>Մաքրել բոլորը</span>
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y divide-[#F1F5F9] overflow-y-auto">
            {popoverOrders.length === 0 && badges.totalMessages === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                <Bell className="h-6 w-6 text-[#CBD5E1]" />
                <p className="mt-2 text-xs font-semibold text-[#64748B]">
                  Նոր ծանուցումներ չկան
                </p>
              </div>
            ) : (
              <>
                {popoverOrders.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-start justify-between gap-2 px-4 py-3 transition-colors hover:bg-[#F8FAFC]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setNotifPopoverOpen(false)
                        void navigate({
                          to: '/admin/orders',
                          search: { order: o.orderNumber },
                        })
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[#1A2433]">
                          #{o.orderNumber}
                        </span>
                        <StatusPill tone={getOrderStatusTone(o.status)}>
                          {getOrderStatusLabel(o.status)}
                        </StatusPill>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-[#64748B]">
                        {o.customerName} · {formatDram(o.total)}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-[#94A3B8]">
                        {formatAdminDate(o.createdAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        dismissNotificationOrder(o.id)
                      }}
                      aria-label="Մաքրել ծանուցումը"
                      title="Մաքրել"
                      className="shrink-0 rounded-lg p-1 text-[#94A3B8] transition-colors hover:bg-rose-50 hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {badges.totalMessages > 0 && (
                  <Link
                    to="/admin/notifications"
                    onClick={() => setNotifPopoverOpen(false)}
                    className="flex items-center justify-between gap-2 px-4 py-3 text-xs font-semibold text-[#1A2433] transition-colors hover:bg-[#F8FAFC]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-[#10B468]" />
                      <span>Հաճախորդների հաղորդագրություններ</span>
                    </span>
                    <span className="rounded-lg bg-[#E6FCF1] px-2 py-0.5 text-[11px] font-bold text-[#0E9F5A]">
                      {badges.totalMessages}
                    </span>
                  </Link>
                )}
              </>
            )}
          </div>

          <div className="border-t border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5 text-center">
            <Link
              to="/admin/notifications"
              onClick={() => setNotifPopoverOpen(false)}
              className="text-xs font-bold text-[#0E9F5A] hover:underline"
            >
              Դիտել բոլոր ծանուցումները
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
