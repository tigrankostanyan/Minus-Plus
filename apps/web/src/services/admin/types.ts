import type { OrderPaymentMethod, OrderStatus } from '~/constants/orders'
import type {
  Category,
  DealItem,
  FileItem,
  HeroSlide,
  OrderLocation,
  Product,
  PromoBannerItem,
  StoreContact,
} from '~/types/shop'

export type { OrderPaymentMethod, OrderStatus }

export interface AdminUser {
  id: number
  name: string
  email: string
  phone?: string | null
  role: 'admin' | 'manager' | 'courier' | 'user'
  avatar?: string | null
  mfaEnabledAt?: string | null
}

export type SignInResult =
  | { status: 'success'; user: AdminUser }
  | { status: 'mfa_required'; mfaToken: string }

export interface MfaStatusResponse {
  enabled: boolean
  enrolledAt: string | null
  recoveryCodesRemaining: number
}

export interface MfaEnrollResponse {
  secret: string
  otpauthUri: string
  qrCodeDataUrl: string
}

export interface MfaVerifyResponse {
  enabled: boolean
  enrolledAt: string
  recoveryCodes: string[]
  recoveryCodesRemaining: number
}

export interface EmailChangeRequestResponse {
  email: string
  maskedEmail: string
  expiresInSeconds: number
  cooldownSeconds: number
  deliveryChannel?: 'email' | 'console'
}

export interface EmailChangeVerifyResponse {
  verificationToken: string
  expiresInSeconds: number
}

export interface PasswordResetRequestResponse {
  expiresInSeconds: number
  cooldownSeconds: number
  message?: string
}

export interface PasswordResetValidateResponse {
  maskedEmail: string
  expiresAt: string
  remainingSeconds: number
  verified: boolean
}

export interface PasswordResetVerifyResponse {
  verified: boolean
  expiresAt: string
  remainingSeconds: number
  message?: string
}

export interface PasswordResetConfirmResponse {
  message?: string
}

export interface AdminProduct extends Product {
  dbId: number
  isActive: boolean
}

export interface AdminCategory extends Category {
  dbId: number
  isActive: boolean
  sortControl: number
}

export interface AdminDeal extends DealItem {
  dbId: number
  isActive: boolean
}

export interface AdminPromoBanner extends PromoBannerItem {
  dbId: number
  isActive: boolean
}

export interface AdminHeroSlide extends HeroSlide {
  dbId: number
  isActive: boolean
}

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded'

export interface AdminOrderItem {
  id: number
  productId: number | null
  productSku: string
  productName: string
  productImage: string | null
  selectedPack: string
  variantId?: string | null
  variantLabel?: string | null
  variantColor?: string | null
  unitPrice: number
  quantity: number
  lineTotal: number
  product?: {
    id: number
    image?: string | null
    files?: FileItem[] | null
  } | null
}

export interface AdminOrder {
  id: number
  orderNumber: string
  customerName: string
  phone: string
  address: string
  deliveryDistrict: string
  locationLat?: number | null
  locationLng?: number | null
  locationAccuracy?: number | null
  locationMapsUrl?: string | null
  locationResolvedAddress?: string | null
  paymentMethod: OrderPaymentMethod
  paymentStatus: PaymentStatus
  subtotal: number
  discountAmount: number
  deliveryFee: number
  deliveryDistanceKm?: number | null
  deliveryFeePerKm?: number | null
  deliveryDistanceSource?: 'road' | 'estimate' | 'direct' | null
  total: number
  itemCount: number
  status: OrderStatus
  deliveryTimeframe: string | null
  notes: string | null
  createdAt: string
  items?: AdminOrderItem[]
  location?: OrderLocation
}

export interface DashboardSummary {
  totalProducts: number
  activeProducts: number
  draftProducts: number
  lowStockProducts: number
  outOfStockProducts: number
  totalOrders: number
  pendingOrders: number
  activeOrders: number
  deliveredOrders: number
  cancelledOrders: number
  todayOrders: number
  todayRevenue: number
  totalRevenue: number
  totalOrderValue: number
  todayOrderValue: number
  totalCustomers: number
  activeDeals: number
  totalSubscribers: number
  totalMessages: number
}

export interface LowStockProduct {
  id: string
  dbId: number
  name: string
  sku: string
  unit: string
  price: number
  stock: number
  image: string
  files?: FileItem[]
  categoryLabel: string
}

export interface DashboardAnalyticsResponse {
  activityData: Array<{ date: string; orders: number; revenue: number }>
  categoryData: Array<{ name: string; value: number; color: string }>
  recentOrders: AdminOrder[]
  lowStockList: LowStockProduct[]
  summary: DashboardSummary
}

export interface CustomerSummary {
  phone: string
  customerName: string
  deliveryDistrict: string
  address: string
  ordersCount: number
  totalSpent: number
  lastOrderAt: string
  lastStatus: string
}

export interface ContactMessageItem {
  id: number
  name: string
  lastname?: string | null
  email: string
  phone: string
  subject?: string | null
  message: string
  createdAt: string
}

export interface SubscriberItem {
  id: number
  email: string
  isActive: boolean
  createdAt: string
}

export interface FullStoreContact extends StoreContact {
  map_iframe?: string
  facebook?: string | null
  instagram?: string | null
  whatsapp?: string | null
  telegram?: string | null
}
