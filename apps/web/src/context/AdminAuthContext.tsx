import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  AdminApiError,
  getDashboardAnalytics,
  getMe,
  logout as apiLogout,
  logoutAll as apiLogoutAll,
  setAdminLoggedOut,
  setAdminUnauthorizedHandler,
  signIn as apiSignIn,
  verifyMfaChallenge as apiVerifyMfaChallenge,
  type AdminOrder,
  type AdminUser,
  type SignInResult,
} from '~/services/adminApi'
import { useToastActions } from '~/context/ToastContext'
import {
  EMPTY_BADGES,
  type AdminAuthContextValue,
  type AdminBadges,
  type AdminLiveContextValue,
  type AdminOrderStreamEvent,
} from './adminAuth/adminAuthTypes'
import { useAdminSeenState } from './adminAuth/adminSeenState'
import { useAdminOrderStream } from './adminAuth/useAdminOrderStream'

export type { AdminBadges, AdminOrderStreamEvent }

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null)
const AdminLiveContext = createContext<AdminLiveContextValue | null>(null)

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const { pushToast } = useToastActions()
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [badges, setBadges] = useState<AdminBadges>(EMPTY_BADGES)
  const [recentOrders, setRecentOrders] = useState<AdminOrder[]>([])

  const {
    dismissedNotificationOrderIds,
    unseenOrdersCount,
    unreadNotificationsCount,
    clampSeenMessageCount,
    markOrdersSeen,
    markNotificationsSeen,
    dismissNotificationOrder,
    dismissAllNotificationOrders,
  } = useAdminSeenState(recentOrders, badges)

  const refreshBadges = useCallback(
    async (options?: { fresh?: boolean }) => {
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
        clampSeenMessageCount(next.totalMessages)
      } catch {
        // Ignore badge fetch failures.
      }
    },
    [clampSeenMessageCount],
  )

  const refreshUser = useCallback(async (): Promise<AdminUser | null> => {
    try {
      const me = await getMe()
      const adminUser = me && me.role === 'admin' ? me : null
      if (adminUser) setAdminLoggedOut(false)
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
      setAdminLoggedOut(false)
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
      setAdminLoggedOut(false)
      setUser(loggedIn)
      void refreshBadges()
      return loggedIn
    },
    [refreshBadges],
  )

  const logout = useCallback(async () => {
    setAdminLoggedOut(true)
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
    setAdminLoggedOut(true)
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

  const { sseConnected, orderEventVersion, lastOrderEvent } = useAdminOrderStream({
    user,
    refreshBadges,
    setRecentOrders,
    pushToast,
  })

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
    [user, loading, refreshUser, refreshBadges, login, completeMfaLogin, logout, logoutAll],
  )

  const liveValue = useMemo<AdminLiveContextValue>(
    () => ({
      badges,
      recentOrders,
      unseenOrdersCount,
      unreadNotificationsCount,
      dismissedNotificationOrderIds,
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
      dismissedNotificationOrderIds,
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
