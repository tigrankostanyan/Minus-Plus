import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  AdminApiError,
  getDashboardAnalytics,
  getMe,
  logout as apiLogout,
  logoutAll as apiLogoutAll,
  setAdminUnauthorizedHandler,
  signIn as apiSignIn,
  verifyMfaChallenge as apiVerifyMfaChallenge,
  type AdminOrder,
  type AdminUser,
  type SignInResult,
} from '~/services/adminApi'
import { useToastActions } from '~/context/ToastContext'
import { formatDram } from '~/utils/format'

export interface AdminBadges {
  pendingOrders: number
  lowStockProducts: number
  outOfStockProducts: number
  totalMessages: number
}

const EMPTY_BADGES: AdminBadges = {
  pendingOrders: 0,
  lowStockProducts: 0,
  outOfStockProducts: 0,
  totalMessages: 0,
}

const SEEN_STATE_STORAGE_KEY = 'pm_admin_seen_state_v1'
const MAX_TRACKED_IDS = 200

interface AdminSeenState {
  seenOrderIds: number[]
  seenNotificationOrderIds: number[]
  dismissedNotificationOrderIds: number[]
  seenMessageCount: number
}

const EMPTY_SEEN_STATE: AdminSeenState = {
  seenOrderIds: [],
  seenNotificationOrderIds: [],
  dismissedNotificationOrderIds: [],
  seenMessageCount: 0,
}

function readSeenState(): AdminSeenState {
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

function writeSeenState(state: AdminSeenState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SEEN_STATE_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function mergeUniqueIds(existing: number[], incoming: number[]): number[] {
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

export interface AdminOrderStreamEvent {
  event: 'order_created' | 'order_updated' | 'order_deleted'
  order: AdminOrder | { id: number } | null
  ts: number
}

interface AdminAuthContextValue {
  user: AdminUser | null
  loading: boolean
  refreshUser: () => Promise<AdminUser | null>
  refreshBadges: (options?: { fresh?: boolean }) => Promise<void>
  login: (email: string, password: string) => Promise<SignInResult>
  completeMfaLogin: (payload: {
    mfaToken: string
    code?: string
    recoveryCode?: string
  }) => Promise<AdminUser>
  logout: () => Promise<void>
  logoutAll: () => Promise<void>
}

interface AdminLiveContextValue {
  badges: AdminBadges
  recentOrders: AdminOrder[]
  unseenOrdersCount: number
  unreadNotificationsCount: number
  dismissedNotificationOrderIds: number[]
  markOrdersSeen: (orderIds?: number[]) => void
  markNotificationsSeen: (orderIds?: number[]) => void
  dismissNotificationOrder: (orderId: number) => void
  dismissAllNotificationOrders: (orderIds?: number[]) => void
  sseConnected: boolean
  orderEventVersion: number
  lastOrderEvent: AdminOrderStreamEvent | null
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null)
const AdminLiveContext = createContext<AdminLiveContextValue | null>(null)

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const { pushToast } = useToastActions()
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [badges, setBadges] = useState<AdminBadges>(EMPTY_BADGES)
  const [recentOrders, setRecentOrders] = useState<AdminOrder[]>([])
  const [seenState, setSeenState] = useState<AdminSeenState>(() => readSeenState())
  const [sseConnected, setSseConnected] = useState(false)
  const [orderEventVersion, setOrderEventVersion] = useState(0)
  const [lastOrderEvent, setLastOrderEvent] = useState<AdminOrderStreamEvent | null>(null)
  const lastOrderToastAtRef = useRef(0)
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

  const markOrdersSeen = useCallback(
    (orderIds?: number[]) => {
      const ids = [
        ...recentOrdersRef.current.map((o) => o.id),
        ...(orderIds ?? []),
      ]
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
      const ids = [
        ...recentOrdersRef.current.map((o) => o.id),
        ...(orderIds ?? []),
      ]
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
      const ids = [
        ...recentOrdersRef.current.map((o) => o.id),
        ...(orderIds ?? []),
      ]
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

  const refreshBadges = useCallback(async (options?: { fresh?: boolean }) => {
    try {
      const data = await getDashboardAnalytics({ fresh: options?.fresh })
      const next: AdminBadges = {
        pendingOrders: data.summary.pendingOrders ?? 0,
        lowStockProducts: data.summary.lowStockProducts ?? 0,
        outOfStockProducts: data.summary.outOfStockProducts ?? 0,
        totalMessages: data.summary.totalMessages ?? 0,
      }
      if (Array.isArray(data.recentOrders)) {
        setRecentOrders(data.recentOrders)
      }
      setBadges((prev) =>
        prev.pendingOrders === next.pendingOrders &&
        prev.lowStockProducts === next.lowStockProducts &&
        prev.outOfStockProducts === next.outOfStockProducts &&
        prev.totalMessages === next.totalMessages
          ? prev
          : next,
      )
      setSeenState((prev) => {
        if (prev.seenMessageCount <= next.totalMessages) return prev
        const adjusted = { ...prev, seenMessageCount: next.totalMessages }
        writeSeenState(adjusted)
        return adjusted
      })
    } catch {
      // Ignore badge fetch failures
    }
  }, [])

  const refreshUser = useCallback(async (): Promise<AdminUser | null> => {
    try {
      const me = await getMe()
      const adminUser = me && me.role === 'admin' ? me : null
      setUser(adminUser)
      if (adminUser) {
        void refreshBadges()
      } else {
        setBadges(EMPTY_BADGES)
      }
      return adminUser
    } catch {
      setUser(null)
      setBadges(EMPTY_BADGES)
      return null
    }
  }, [refreshBadges])

  useEffect(() => {
    setAdminUnauthorizedHandler(() => {
      setUser(null)
      setBadges(EMPTY_BADGES)
    })
    return () => setAdminUnauthorizedHandler(null)
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const me = await getMe()
        if (!active) return
        const adminUser = me && me.role === 'admin' ? me : null
        setUser(adminUser)
        if (adminUser) {
          void refreshBadges()
        }
      } catch {
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [refreshBadges])

  const login = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      const result = await apiSignIn(email, password)
      if (result.status === 'mfa_required') {
        return result
      }
      if (result.user.role !== 'admin') {
        throw new Error('Մուտքը թույլատրված է միայն ադմինիստրատորին')
      }
      setUser(result.user)
      void refreshBadges()
      return result
    },
    [refreshBadges],
  )

  const completeMfaLogin = useCallback(
    async (payload: {
      mfaToken: string
      code?: string
      recoveryCode?: string
    }): Promise<AdminUser> => {
      const loggedIn = await apiVerifyMfaChallenge(payload)
      if (loggedIn.role !== 'admin') {
        throw new Error('Մուտքը թույլատրված է միայն ադմինիստրատորին')
      }
      setUser(loggedIn)
      void refreshBadges()
      return loggedIn
    },
    [refreshBadges],
  )

  const logout = useCallback(async () => {
    try {
      await apiLogout()
    } catch {
      // Clear local auth state even if the server session has already expired.
    } finally {
      setUser(null)
      setBadges(EMPTY_BADGES)
    }
  }, [])

  const logoutAll = useCallback(async () => {
    try {
      await apiLogoutAll()
      setUser(null)
      setBadges(EMPTY_BADGES)
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        setUser(null)
        setBadges(EMPTY_BADGES)
        return
      }
      throw err
    }
  }, [])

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
          // Ignore malformed SSE frames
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
  }, [user, refreshBadges, pushToast])

  const authValue = useMemo<AdminAuthContextValue>(
    () => ({
      user,
      loading,
      refreshUser,
      refreshBadges,
      login,
      completeMfaLogin,
      logout,
      logoutAll,
    }),
    [
      user,
      loading,
      refreshUser,
      refreshBadges,
      login,
      completeMfaLogin,
      logout,
      logoutAll,
    ],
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

  const liveValue = useMemo<AdminLiveContextValue>(
    () => ({
      badges,
      recentOrders,
      unseenOrdersCount,
      unreadNotificationsCount,
      dismissedNotificationOrderIds: seenState.dismissedNotificationOrderIds,
      markOrdersSeen,
      markNotificationsSeen,
      dismissNotificationOrder,
      dismissAllNotificationOrders,
      sseConnected,
      orderEventVersion,
      lastOrderEvent,
    }),
    [
      badges,
      recentOrders,
      unseenOrdersCount,
      unreadNotificationsCount,
      seenState.dismissedNotificationOrderIds,
      markOrdersSeen,
      markNotificationsSeen,
      dismissNotificationOrder,
      dismissAllNotificationOrders,
      sseConnected,
      orderEventVersion,
      lastOrderEvent,
    ],
  )

  return (
    <AdminAuthContext.Provider value={authValue}>
      <AdminLiveContext.Provider value={liveValue}>
        {children}
      </AdminLiveContext.Provider>
    </AdminAuthContext.Provider>
  )
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext)
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider')
  }
  return ctx
}

export function useAdminLive(): AdminLiveContextValue {
  const ctx = useContext(AdminLiveContext)
  if (!ctx) {
    throw new Error('useAdminLive must be used inside AdminAuthProvider')
  }
  return ctx
}
