import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { AdminOrder, AdminUser } from '~/services/adminApi'
import type { ToastItem } from '~/types/shop'
import { formatDram } from '~/utils/format'
import type { AdminOrderStreamEvent } from './adminAuthTypes'

interface UseAdminOrderStreamOptions {
  user: AdminUser | null
  refreshBadges: (options?: { fresh?: boolean }) => Promise<void>
  setRecentOrders: Dispatch<SetStateAction<AdminOrder[]>>
  pushToast: (payload: Omit<ToastItem, 'id'>) => void
}

export function useAdminOrderStream({
  user,
  refreshBadges,
  setRecentOrders,
  pushToast,
}: UseAdminOrderStreamOptions) {
  const [sseConnected, setSseConnected] = useState(false)
  const [orderEventVersion, setOrderEventVersion] = useState(0)
  const [lastOrderEvent, setLastOrderEvent] = useState<AdminOrderStreamEvent | null>(null)
  const lastOrderToastAtRef = useRef(0)

  useEffect(() => {
    if (typeof window === 'undefined' || !user || user.role !== 'admin') {
      setSseConnected(false)
      return
    }

    let closed = false
    let source: EventSource | null = null
    let reconnectTimer: number | null = null
    let sseBurstTimer: number | null = null
    let reconnectAttempt = 0
    let hiddenAt = 0

    const scheduleCoalescedRefresh = () => {
      if (sseBurstTimer !== null) return
      sseBurstTimer = window.setTimeout(() => {
        sseBurstTimer = null
        if (closed) return
        setOrderEventVersion((v) => v + 1)
        void refreshBadges({ fresh: true })
      }, 600)
    }

    const scheduleReconnect = () => {
      if (closed || reconnectTimer !== null) return
      const delay = Math.min(30_000, 2000 * Math.pow(2, reconnectAttempt))
      reconnectAttempt = Math.min(reconnectAttempt + 1, 5)
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null
        if (!closed && document.visibilityState === 'visible') {
          connect()
        }
      }, delay)
    }

    const connect = () => {
      if (closed) return
      source?.close()
      source = new EventSource('/api/v1/orders/stream', { withCredentials: true })

      source.onopen = () => {
        if (!closed) {
          reconnectAttempt = 0
          setSseConnected(true)
        }
      }

      source.onmessage = (evt) => {
        if (closed || !evt.data) return
        try {
          const payload = JSON.parse(evt.data) as {
            event?: string
            order?: AdminOrder | { id: number } | null
            ts?: number
          }
          if (payload.event === 'connected') {
            reconnectAttempt = 0
            setSseConnected(true)
            return
          }
          if (
            payload.event === 'order_created' ||
            payload.event === 'order_updated' ||
            payload.event === 'order_deleted'
          ) {
            setLastOrderEvent({
              event: payload.event,
              order: payload.order ?? null,
              ts: payload.ts ?? Date.now(),
            })
            scheduleCoalescedRefresh()

            if (payload.event === 'order_created' && payload.order && 'orderNumber' in payload.order) {
              const createdOrder = payload.order
              setRecentOrders((prev) => {
                const filtered = prev.filter((o) => o.id !== createdOrder.id)
                return [createdOrder, ...filtered].slice(0, 12)
              })
              const now = Date.now()
              const shouldPlaySound = now - lastOrderToastAtRef.current >= 1500
              lastOrderToastAtRef.current = now
              pushToast({
                title: `Նոր պատվեր · ${createdOrder.orderNumber}`,
                subtitle: `${createdOrder.customerName} · ${formatDram(createdOrder.total)}`,
                type: 'success',
                ...(shouldPlaySound ? {} : { sound: 'none' }),
              })
            } else if (payload.event === 'order_updated' && payload.order && 'orderNumber' in payload.order) {
              const updatedOrder = payload.order
              setRecentOrders((prev) =>
                prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)),
              )
            } else if (payload.event === 'order_deleted' && payload.order && 'id' in payload.order) {
              const deletedId = payload.order.id
              setRecentOrders((prev) => prev.filter((o) => o.id !== deletedId))
            }
          }
        } catch {
          // Ignore malformed SSE frames.
        }
      }

      source.onerror = () => {
        if (closed) return
        setSseConnected(false)
        if (source?.readyState === EventSource.CLOSED) {
          source.close()
          source = null
          scheduleReconnect()
        }
      }
    }

    connect()

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
        return
      }
      if (!source || source.readyState === EventSource.CLOSED) {
        reconnectAttempt = 0
        connect()
      }
      if (hiddenAt > 0 && Date.now() - hiddenAt >= 5000) {
        scheduleCoalescedRefresh()
      }
    }
    const handleOnline = () => {
      if (!source || source.readyState === EventSource.CLOSED) {
        reconnectAttempt = 0
        connect()
      }
      scheduleCoalescedRefresh()
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('online', handleOnline)

    return () => {
      closed = true
      setSseConnected(false)
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)
      if (sseBurstTimer !== null) window.clearTimeout(sseBurstTimer)
      source?.close()
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('online', handleOnline)
    }
  }, [user, refreshBadges, setRecentOrders, pushToast])

  return {
    sseConnected,
    orderEventVersion,
    lastOrderEvent,
  }
}
