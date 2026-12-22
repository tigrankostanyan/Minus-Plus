import type { AdminOrder, AdminUser, SignInResult } from '~/services/adminApi'

export interface AdminBadges {
  pendingOrders: number
  lowStockProducts: number
  outOfStockProducts: number
  totalMessages: number
}

export const EMPTY_BADGES: AdminBadges = {
  pendingOrders: 0,
  lowStockProducts: 0,
  outOfStockProducts: 0,
  totalMessages: 0,
}

export interface AdminSeenState {
  seenOrderIds: number[]
  seenNotificationOrderIds: number[]
  dismissedNotificationOrderIds: number[]
  seenMessageCount: number
}

export const EMPTY_SEEN_STATE: AdminSeenState = {
  seenOrderIds: [],
  seenNotificationOrderIds: [],
  dismissedNotificationOrderIds: [],
  seenMessageCount: 0,
}

export interface AdminOrderStreamEvent {
  event: 'order_created' | 'order_updated' | 'order_deleted'
  order: AdminOrder | { id: number } | null
  ts: number
}

export interface AdminAuthContextValue {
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

export interface AdminLiveContextValue {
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
