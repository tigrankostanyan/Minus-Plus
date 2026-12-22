import { useCallback, useMemo, useRef, useState } from 'react'
import type { AdminOrder } from '~/services/adminApi'
import {
  EMPTY_BADGES,
  EMPTY_SEEN_STATE,
  type AdminBadges,
  type AdminSeenState,
} from './adminAuthTypes'

const SEEN_STATE_STORAGE_KEY = 'pm_admin_seen_state_v1'
const MAX_TRACKED_IDS = 200

export function readSeenState(): AdminSeenState {
  if (typeof window === 'undefined') return EMPTY_SEEN_STATE
  try {
    const raw = window.localStorage.getItem(SEEN_STATE_STORAGE_KEY)
    if (!raw) return EMPTY_SEEN_STATE
    const parsed = JSON.parse(raw) as Partial<AdminSeenState>
    const toIds = (val: unknown) =>
      Array.isArray(val)
        ? val
            .map((n) => Number(n))
            .filter((n) => Number.isInteger(n) && n > 0)
            .slice(-MAX_TRACKED_IDS)
        : []
    return {
      seenOrderIds: toIds(parsed.seenOrderIds),
      seenNotificationOrderIds: toIds(parsed.seenNotificationOrderIds),
      dismissedNotificationOrderIds: toIds(parsed.dismissedNotificationOrderIds),
      seenMessageCount: Math.max(0, Number(parsed.seenMessageCount) || 0),
    }
  } catch {
    return EMPTY_SEEN_STATE
  }
}

export function writeSeenState(state: AdminSeenState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SEEN_STATE_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota or private mode errors.
  }
}

export function mergeUniqueIds(existing: number[], incoming: number[]): number[] {
  if (incoming.length === 0) return existing
  const set = new Set(existing)
  let changed = false
  for (const id of incoming) {
    if (Number.isInteger(id) && id > 0 && !set.has(id)) {
      set.add(id)
      changed = true
    }
  }
  if (!changed) return existing
  return Array.from(set).slice(-MAX_TRACKED_IDS)
}

export function useAdminSeenState(recentOrders: AdminOrder[], badges: AdminBadges) {
  const [seenState, setSeenState] = useState<AdminSeenState>(() => readSeenState())
  const recentOrdersRef = useRef<AdminOrder[]>([])
  recentOrdersRef.current = recentOrders
  const badgesRef = useRef<AdminBadges>(EMPTY_BADGES)
  badgesRef.current = badges

  const updateSeenState = useCallback((updater: (prev: AdminSeenState) => AdminSeenState) => {
    setSeenState((prev) => {
      const next = updater(prev)
      if (next !== prev) {
        writeSeenState(next)
      }
      return next
    })
  }, [])

  const clampSeenMessageCount = useCallback((totalMessages: number) => {
    setSeenState((prev) => {
      if (prev.seenMessageCount <= totalMessages) return prev
      const adjusted = { ...prev, seenMessageCount: totalMessages }
      writeSeenState(adjusted)
      return adjusted
    })
  }, [])

  const markOrdersSeen = useCallback(
    (orderIds?: number[]) => {
      const ids = [...recentOrdersRef.current.map((o) => o.id), ...(orderIds ?? [])]
      updateSeenState((prev) => {
        const merged = mergeUniqueIds(prev.seenOrderIds, ids)
        if (merged === prev.seenOrderIds) return prev
        return { ...prev, seenOrderIds: merged }
      })
    },
    [updateSeenState],
  )

  const markNotificationsSeen = useCallback(
    (orderIds?: number[]) => {
      const ids = [...recentOrdersRef.current.map((o) => o.id), ...(orderIds ?? [])]
      const currentMsgCount = badgesRef.current.totalMessages
      updateSeenState((prev) => {
        const merged = mergeUniqueIds(prev.seenNotificationOrderIds, ids)
        if (
          merged === prev.seenNotificationOrderIds &&
          prev.seenMessageCount === currentMsgCount
        ) {
          return prev
        }
        return {
          ...prev,
          seenNotificationOrderIds: merged,
          seenMessageCount: currentMsgCount,
        }
      })
    },
    [updateSeenState],
  )

  const dismissNotificationOrder = useCallback(
    (orderId: number) => {
      updateSeenState((prev) => {
        const dismissed = mergeUniqueIds(prev.dismissedNotificationOrderIds, [orderId])
        const seen = mergeUniqueIds(prev.seenNotificationOrderIds, [orderId])
        if (
          dismissed === prev.dismissedNotificationOrderIds &&
          seen === prev.seenNotificationOrderIds
        ) {
          return prev
        }
        return {
          ...prev,
          dismissedNotificationOrderIds: dismissed,
          seenNotificationOrderIds: seen,
        }
      })
    },
    [updateSeenState],
  )

  const dismissAllNotificationOrders = useCallback(
    (orderIds?: number[]) => {
      const ids = [...recentOrdersRef.current.map((o) => o.id), ...(orderIds ?? [])]
      const currentMsgCount = badgesRef.current.totalMessages
      updateSeenState((prev) => {
        const dismissed = mergeUniqueIds(prev.dismissedNotificationOrderIds, ids)
        const seen = mergeUniqueIds(prev.seenNotificationOrderIds, ids)
        if (
          dismissed === prev.dismissedNotificationOrderIds &&
          seen === prev.seenNotificationOrderIds &&
          prev.seenMessageCount === currentMsgCount
        ) {
          return prev
        }
        return {
          ...prev,
          dismissedNotificationOrderIds: dismissed,
          seenNotificationOrderIds: seen,
          seenMessageCount: currentMsgCount,
        }
      })
    },
    [updateSeenState],
  )

  const unseenOrdersCount = useMemo(() => {
    const seenSet = new Set(seenState.seenOrderIds)
    return recentOrders.filter(
      (o) => o.status === 'PENDING_APPROVAL' && !seenSet.has(o.id),
    ).length
  }, [recentOrders, seenState.seenOrderIds])

  const unreadNotificationsCount = useMemo(() => {
    const seenNotifSet = new Set(seenState.seenNotificationOrderIds)
    const dismissedSet = new Set(seenState.dismissedNotificationOrderIds)
    const unreadOrders = recentOrders.filter(
      (o) =>
        o.status === 'PENDING_APPROVAL' &&
        !seenNotifSet.has(o.id) &&
        !dismissedSet.has(o.id),
    ).length
    const unreadMessages = Math.max(0, badges.totalMessages - seenState.seenMessageCount)
    return unreadOrders + unreadMessages
  }, [recentOrders, seenState, badges.totalMessages])

  return {
    dismissedNotificationOrderIds: seenState.dismissedNotificationOrderIds,
    unseenOrdersCount,
    unreadNotificationsCount,
    clampSeenMessageCount,
    markOrdersSeen,
    markNotificationsSeen,
    dismissNotificationOrder,
    dismissAllNotificationOrders,
  }
}
