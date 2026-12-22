import type { OrderPaymentMethod, OrderStatus } from '~/constants/orders'
import {
  API_BASE,
  createTimeoutSignal,
  ensureCsrfToken,
  fetchCsrfToken,
} from '~/lib/httpClient'
import { invalidateStorefrontCaches } from '~/services/productService'
import type { SiteImageSlot } from '~/lib/media'
import type {
  AboutInfo,
  AboutPageContent,
  Category,
  DealItem,
  FileItem,
  HeroSlide,
  OrderLocation,
  Product,
  PromoBannerItem,
  SiteSettingsData,
  StoreContact,
} from '~/types/shop'

export type { OrderPaymentMethod, OrderStatus }

export class AdminApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'AdminApiError'
    this.status = status
    this.code = code
  }
}

let unauthorizedHandler: (() => void) | null = null

export function setAdminUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

async function request<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
    body?: unknown
    timeoutMs?: number
    signal?: AbortSignal
  } = {},
): Promise<T> {
  const method = options.method ?? 'GET'
  const isMutation = method !== 'GET'
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData

  const send = async (csrfToken: string | null) => {
    const headers: Record<string, string> = {}
    if (isMutation && csrfToken) {
      headers['X-CSRF-Token'] = csrfToken
    }
    let payloadBody: BodyInit | undefined
    if (options.body !== undefined) {
      if (isFormData) {
        payloadBody = options.body as FormData
      } else {
        headers['Content-Type'] = 'application/json'
        payloadBody = JSON.stringify(options.body)
      }
    }

    const timeoutMs = options.timeoutMs ?? (isFormData ? 60000 : 15000)
    const { signal: combinedSignal, cleanup } = createTimeoutSignal(timeoutMs, options.signal)
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method,
        credentials: 'include',
        headers,
        body: payloadBody,
        signal: combinedSignal,
      })

      const data = (await res.json().catch(() => null)) as
        | (T & { message?: string; code?: string; error?: string; csrfToken?: string })
        | null

      return { res, data }
    } finally {
      cleanup()
    }
  }

  let csrfToken = isMutation ? await ensureCsrfToken() : null
  let { res, data } = await send(csrfToken)

  if (
    isMutation &&
    res.status === 403 &&
    data?.code?.startsWith('CSRF')
  ) {
    csrfToken = data.csrfToken || (await fetchCsrfToken())
    if (csrfToken) {
      const retried = await send(csrfToken)
      res = retried.res
      data = retried.data
    }
  }

  if (!res.ok) {
    const errorCode = data?.code || data?.error
    const isPasswordCheckFailure =
      errorCode === 'INVALID_PASSWORD' ||
      errorCode === 'MFA_INVALID_PASSWORD' ||
      path === '/user/updateMyPassword' ||
      path === '/user/mfa/disable' ||
      path === '/user/mfa/recovery-codes' ||
      path === '/user/email-change/request'
    if (
      res.status === 401 &&
      !isPasswordCheckFailure &&
      path !== '/user/signIn' &&
      path !== '/auth/mfa/challenge' &&
      path !== '/user/me' &&
      path !== '/user/session' &&
      path !== '/user/logout' &&
      path !== '/user/logout-all'
    ) {
      unauthorizedHandler?.()
    }
    throw new AdminApiError(
      data?.message || `Հարցումը ձախողվեց (${res.status})`,
      res.status,
      errorCode,
    )
  }

  if (isMutation && res.ok) {
    invalidateStorefrontCaches()
  }

  return (data ?? ({} as T))
}

/* ─────────────────────────── Types ─────────────────────────── */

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
  deliveredOrders: number
  cancelledOrders: number
  todayOrders: number
  todayRevenue: number
  totalRevenue: number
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

/* ─────────────────────────── Auth ─────────────────────────── */

export async function getMe(): Promise<AdminUser | null> {
  try {
    const res = await request<{ user?: AdminUser | null }>('/user/session')
    return res.user ?? null
  } catch (err) {
    if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
      return null
    }
    throw err
  }
}

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const res = await request<{ status: string; user?: AdminUser; mfaToken?: string }>(
    '/user/signIn',
    {
      method: 'POST',
      body: { email, password },
    },
  )
  if (res.status === 'mfa_required' && res.mfaToken) {
    return { status: 'mfa_required', mfaToken: res.mfaToken }
  }
  if (!res.user) {
    throw new AdminApiError('Մուտքի տվյալները չեն հաստատվել', 401)
  }
  return { status: 'success', user: res.user }
}

export async function verifyMfaChallenge(payload: {
  mfaToken: string
  code?: string
  recoveryCode?: string
}): Promise<AdminUser> {
  const res = await request<{ user?: AdminUser }>('/auth/mfa/challenge', {
    method: 'POST',
    body: payload,
  })
  if (!res.user) {
    throw new AdminApiError('Երկփուլային հաստատումը ձախողվեց', 401)
  }
  return res.user
}

export async function logout(): Promise<void> {
  await request('/user/logout', { method: 'POST' })
}

export async function logoutAll(): Promise<void> {
  await request('/user/logout-all', { method: 'POST' })
}

export async function updateMyPassword(payload: {
  passwordCurrent: string
  password: string
  totpCode?: string
}): Promise<AdminUser> {
  const res = await request<{ user: AdminUser }>('/user/updateMyPassword', {
    method: 'PATCH',
    body: payload,
  })
  return res.user
}

/* ─────────────────────────── 2FA & Email Change ─────────────────────────── */

export async function getMfaStatus(): Promise<MfaStatusResponse> {
  const res = await request<MfaStatusResponse>('/user/mfa/status')
  return {
    enabled: Boolean(res.enabled),
    enrolledAt: res.enrolledAt ?? null,
    recoveryCodesRemaining: res.recoveryCodesRemaining ?? 0,
  }
}

export async function enrollMfa(): Promise<MfaEnrollResponse> {
  return request<MfaEnrollResponse>('/user/mfa/enroll', {
    method: 'POST',
  })
}

export async function verifyMfaEnrollment(code: string): Promise<MfaVerifyResponse> {
  return request<MfaVerifyResponse>('/user/mfa/verify', {
    method: 'POST',
    body: { code },
  })
}

export async function disableMfa(payload: {
  password: string
  code: string
}): Promise<{ enabled: boolean }> {
  return request<{ enabled: boolean }>('/user/mfa/disable', {
    method: 'POST',
    body: payload,
  })
}

export async function regenerateMfaRecoveryCodes(payload: {
  password: string
  code: string
}): Promise<{ recoveryCodes: string[]; recoveryCodesRemaining: number }> {
  return request<{ recoveryCodes: string[]; recoveryCodesRemaining: number }>(
    '/user/mfa/recovery-codes',
    {
      method: 'POST',
      body: payload,
    },
  )
}

export async function requestEmailChange(payload: {
  passwordCurrent: string
  totpCode?: string
}): Promise<EmailChangeRequestResponse> {
  return request<EmailChangeRequestResponse>('/user/email-change/request', {
    method: 'POST',
    body: payload,
  })
}

export async function verifyEmailChangeCode(
  code: string,
): Promise<EmailChangeVerifyResponse> {
  return request<EmailChangeVerifyResponse>('/user/email-change/verify', {
    method: 'POST',
    body: { code },
  })
}

export async function confirmEmailChange(payload: {
  verificationToken: string
  newEmail: string
}): Promise<AdminUser> {
  const res = await request<{ user: AdminUser }>('/user/email-change/confirm', {
    method: 'POST',
    body: payload,
  })
  return res.user
}

/* ─────────────────────────── Analytics & Customers ─────────────────────────── */

let inFlightAnalytics: { fresh: boolean; promise: Promise<DashboardAnalyticsResponse> } | null = null

export async function getDashboardAnalytics(options?: {
  fresh?: boolean
  signal?: AbortSignal
}): Promise<DashboardAnalyticsResponse> {
  const wantFresh = Boolean(options?.fresh)
  if (inFlightAnalytics && (!wantFresh || inFlightAnalytics.fresh)) {
    const shared = inFlightAnalytics.promise
    if (!options?.signal) return shared
    const signal = options.signal
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }
    return new Promise<DashboardAnalyticsResponse>((resolve, reject) => {
      const onAbort = () => reject(new DOMException('Aborted', 'AbortError'))
      signal.addEventListener('abort', onAbort, { once: true })
      shared.then(
        (val) => {
          signal.removeEventListener('abort', onAbort)
          resolve(val)
        },
        (err) => {
          signal.removeEventListener('abort', onAbort)
          reject(err)
        },
      )
    })
  }

  const path = wantFresh ? '/admin/analytics?fresh=1' : '/admin/analytics'
  const promise = request<{ data: DashboardAnalyticsResponse }>(path)
    .then((res) => res.data)
    .finally(() => {
      if (inFlightAnalytics?.promise === promise) {
        inFlightAnalytics = null
      }
    })
  inFlightAnalytics = { fresh: wantFresh, promise }

  if (!options?.signal) return promise
  const signal = options.signal
  if (signal.aborted) {
    throw new DOMException('Aborted', 'AbortError')
  }
  return new Promise<DashboardAnalyticsResponse>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort)
        resolve(val)
      },
      (err) => {
        signal.removeEventListener('abort', onAbort)
        reject(err)
      },
    )
  })
}

export async function getAdminCustomersPage(params?: {
  q?: string
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<{ customers: CustomerSummary[]; total: number; page: number; limit: number }> {
  const page = params?.page ?? 1
  const limit = params?.limit ?? 25
  const sp = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  })
  if (params?.q?.trim()) sp.set('q', params.q.trim())
  const res = await request<{
    customers?: CustomerSummary[]
    total?: number
    page?: number
    limit?: number
  }>(`/admin/analytics/customers?${sp.toString()}`, { signal: params?.signal })
  const customers = res.customers ?? []
  return {
    customers,
    total: typeof res.total === 'number' ? res.total : customers.length,
    page: res.page ?? page,
    limit: res.limit ?? limit,
  }
}

export async function getAdminCustomers(
  q?: string,
  signal?: AbortSignal,
): Promise<CustomerSummary[]> {
  const res = await getAdminCustomersPage({ q, page: 1, limit: 100, signal })
  return res.customers
}

/* ─────────────────────────── Products ─────────────────────────── */

export async function getAdminProducts(params?: {
  q?: string
  category?: string
  subcategory?: string
  status?: string
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<AdminProduct[]> {
  const sp = new URLSearchParams({
    includeInactive: 'true',
    page: String(params?.page ?? 1),
    limit: String(params?.limit ?? 24),
  })
  if (params?.q?.trim()) sp.set('q', params.q.trim())
  if (params?.category && params.category !== 'all') sp.set('category', params.category)
  if (params?.subcategory && params.subcategory !== 'all') {
    sp.set('subcategory', params.subcategory)
  }
  if (params?.status && params.status !== 'all') sp.set('status', params.status)
  const res = await request<{ products: AdminProduct[] }>(`/products?${sp.toString()}`, {
    signal: params?.signal,
  })
  return res.products ?? []
}

export async function getAdminProductsPage(params?: {
  q?: string
  category?: string
  subcategory?: string
  status?: string
  tab?: string
  page?: number
  limit?: number
  fields?: 'card' | 'full'
  signal?: AbortSignal
}): Promise<{ products: AdminProduct[]; total: number; page: number; totalPages: number }> {
  const page = params?.page ?? 1
  const limit = params?.limit ?? 10
  const sp = new URLSearchParams({
    includeInactive: 'true',
    page: String(page),
    limit: String(limit),
  })
  if (params?.q?.trim()) sp.set('q', params.q.trim())
  if (params?.category && params.category !== 'all') sp.set('category', params.category)
  if (params?.subcategory && params.subcategory !== 'all') {
    sp.set('subcategory', params.subcategory)
  }
  if (params?.status && params.status !== 'all') sp.set('status', params.status)
  if (params?.tab && params.tab !== 'all') sp.set('tab', params.tab)
  if (params?.fields) sp.set('fields', params.fields)
  const res = await request<{
    products: AdminProduct[]
    total: number
    page?: number
    totalPages?: number
  }>(`/products?${sp.toString()}`, { signal: params?.signal })
  const products = res.products ?? []
  const total = typeof res.total === 'number' ? res.total : products.length
  return {
    products,
    total,
    page: res.page ?? page,
    totalPages: res.totalPages ?? Math.max(1, Math.ceil(total / limit)),
  }
}

export async function getAdminProduct(id: number | string): Promise<AdminProduct | null> {
  const res = await request<{ product?: AdminProduct }>(
    `/products/${encodeURIComponent(String(id))}`,
  )
  return res.product ?? null
}

export async function createProduct(payload: FormData | Record<string, unknown>): Promise<AdminProduct> {
  const res = await request<{ product: AdminProduct }>('/products', {
    method: 'POST',
    body: payload,
  })
  return res.product
}

export async function updateProduct(
  id: number | string,
  payload: FormData | Record<string, unknown>,
): Promise<AdminProduct> {
  const res = await request<{ product: AdminProduct }>(
    `/products/${encodeURIComponent(String(id))}`,
    {
      method: 'PATCH',
      body: payload,
    },
  )
  return res.product
}

export async function updateProductStock(
  id: number | string,
  stock: number,
): Promise<AdminProduct> {
  const res = await request<{ product: AdminProduct }>(
    `/products/${encodeURIComponent(String(id))}/stock`,
    {
      method: 'PATCH',
      body: { stock },
    },
  )
  return res.product
}

export async function deleteProduct(id: number | string): Promise<void> {
  await request(`/products/${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
  })
}

export async function bulkDeleteProducts(payload: {
  ids?: number[]
  all?: boolean
  filters?: {
    q?: string
    category?: string
    subcategory?: string
    status?: string
    tab?: string
  }
}): Promise<{ deletedCount: number }> {
  const res = await request<{ deletedCount: number }>('/products/bulk-delete', {
    method: 'POST',
    body: payload,
  })
  return { deletedCount: res.deletedCount ?? 0 }
}

/* ─────────────────────────── Categories ─────────────────────────── */

export async function getAdminCategories(): Promise<AdminCategory[]> {
  const res = await request<{ categories: AdminCategory[] }>(
    '/categories?includeInactive=true',
  )
  return res.categories ?? []
}

export async function createCategory(
  payload: FormData | Record<string, unknown>,
): Promise<AdminCategory> {
  const res = await request<{ category: AdminCategory }>('/categories', {
    method: 'POST',
    body: payload,
  })
  return res.category
}

export async function updateCategory(
  id: number,
  payload: FormData | Record<string, unknown>,
): Promise<AdminCategory> {
  const res = await request<{ category: AdminCategory }>(`/categories/${id}`, {
    method: 'PATCH',
    body: payload,
  })
  return res.category
}

export async function deleteCategory(id: number): Promise<void> {
  await request(`/categories/${id}`, { method: 'DELETE' })
}

/* ─────────────────────────── Orders ─────────────────────────── */

export async function getAdminOrders(params?: {
  page?: number
  limit?: number
  status?: string
  paymentMethod?: string
  q?: string
  signal?: AbortSignal
}): Promise<{ orders: AdminOrder[]; total: number; page: number; limit: number }> {
  const sp = new URLSearchParams()
  if (params?.page) sp.set('page', String(params.page))
  if (params?.limit) sp.set('limit', String(params.limit))
  if (params?.status && params.status !== 'all') sp.set('status', params.status)
  if (params?.paymentMethod && params.paymentMethod !== 'all') {
    sp.set('paymentMethod', params.paymentMethod)
  }
  if (params?.q?.trim()) sp.set('q', params.q.trim())
  const qs = sp.toString()
  return request<{ orders: AdminOrder[]; total: number; page: number; limit: number }>(
    `/orders${qs ? `?${qs}` : ''}`,
    { signal: params?.signal },
  )
}

export async function getAdminOrder(id: number): Promise<AdminOrder> {
  const res = await request<{ order: AdminOrder }>(`/orders/${id}`)
  return res.order
}

export async function updateOrderStatus(
  id: number,
  payload: {
    status?: OrderStatus
    deliveryTimeframe?: string | null
    paymentStatus?: PaymentStatus
    notes?: string | null
  },
): Promise<AdminOrder> {
  const res = await request<{ order: AdminOrder }>(`/orders/${id}/status`, {
    method: 'PATCH',
    body: payload,
  })
  return res.order
}

export interface StockReviewItem {
  id: number
  orderId: number
  orderNumber: string | null
  orderStatus: string | null
  orderCreatedAt: string | null
  productId: number | null
  productSku: string
  productName: string
  selectedPack: string
  unitPrice: number
  quantity: number
  stockUnits: number | null
  stockUnitsEstimate: number | null
  stockUnitsReviewReason: string | null
}

export async function getStockReviewItems(params?: {
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<{ items: StockReviewItem[]; total: number; page: number; limit: number }> {
  const sp = new URLSearchParams()
  if (params?.page) sp.set('page', String(params.page))
  if (params?.limit) sp.set('limit', String(params.limit))
  const qs = sp.toString()
  return request(`/orders/stock-reviews${qs ? `?${qs}` : ''}`, {
    signal: params?.signal,
  })
}

export async function resolveStockReviewItem(
  itemId: number,
  stockUnits: number,
): Promise<void> {
  await request(`/orders/stock-reviews/${itemId}`, {
    method: 'PATCH',
    body: { stockUnits },
  })
}

export async function deleteOrder(id: number): Promise<void> {
  await request(`/orders/${id}`, { method: 'DELETE' })
}

/* ─────────────────────────── Deals, Banners, Slides ─────────────────────────── */

export async function getAdminDeals(): Promise<AdminDeal[]> {
  const res = await request<{ deals: AdminDeal[] }>('/deals?includeInactive=true')
  return res.deals ?? []
}

export async function createDeal(
  payload: FormData | Record<string, unknown>,
): Promise<AdminDeal> {
  const res = await request<{ deal: AdminDeal }>('/deals', {
    method: 'POST',
    body: payload,
  })
  return res.deal
}

export async function updateDeal(
  dbId: number,
  payload: FormData | Record<string, unknown>,
): Promise<AdminDeal> {
  const res = await request<{ deal: AdminDeal }>(`/deals/${dbId}`, {
    method: 'PATCH',
    body: payload,
  })
  return res.deal
}

export async function deleteDeal(dbId: number): Promise<void> {
  await request(`/deals/${dbId}`, { method: 'DELETE' })
}

export async function getAdminPromoBanners(): Promise<AdminPromoBanner[]> {
  const res = await request<{ promoBanners: AdminPromoBanner[] }>(
    '/promo-banners?includeInactive=true',
  )
  return res.promoBanners ?? []
}

export async function createPromoBanner(
  payload: FormData | Record<string, unknown>,
): Promise<AdminPromoBanner> {
  const res = await request<{ promoBanner: AdminPromoBanner }>('/promo-banners', {
    method: 'POST',
    body: payload,
  })
  return res.promoBanner
}

export async function updatePromoBanner(
  dbId: number,
  payload: FormData | Record<string, unknown>,
): Promise<AdminPromoBanner> {
  const res = await request<{ promoBanner: AdminPromoBanner }>(
    `/promo-banners/${dbId}`,
    {
      method: 'PATCH',
      body: payload,
    },
  )
  return res.promoBanner
}

export async function deletePromoBanner(dbId: number): Promise<void> {
  await request(`/promo-banners/${dbId}`, { method: 'DELETE' })
}

export async function getAdminHeroSlides(): Promise<AdminHeroSlide[]> {
  const res = await request<{ heroSlides: AdminHeroSlide[] }>(
    '/hero-slides?includeInactive=true',
  )
  return res.heroSlides ?? []
}

export async function createHeroSlide(
  payload: FormData | Record<string, unknown>,
): Promise<AdminHeroSlide> {
  const res = await request<{ heroSlide: AdminHeroSlide }>('/hero-slides', {
    method: 'POST',
    body: payload,
  })
  return res.heroSlide
}

export async function updateHeroSlide(
  dbId: number,
  payload: FormData | Record<string, unknown>,
): Promise<AdminHeroSlide> {
  const res = await request<{ heroSlide: AdminHeroSlide }>(`/hero-slides/${dbId}`, {
    method: 'PATCH',
    body: payload,
  })
  return res.heroSlide
}

export async function deleteHeroSlide(dbId: number): Promise<void> {
  await request(`/hero-slides/${dbId}`, { method: 'DELETE' })
}

/* ─────────────────────────── Contact, Messages, Subscribers, About ─────────────────────────── */

export async function getContact(): Promise<FullStoreContact | null> {
  const res = await request<{ contact: FullStoreContact }>('/contact')
  return res.contact ?? null
}

export async function updateContact(
  payload: Partial<FullStoreContact>,
): Promise<FullStoreContact> {
  const res = await request<{ contact: FullStoreContact }>('/contact', {
    method: 'PATCH',
    body: payload,
  })
  return res.contact
}

export async function getContactMessages(signal?: AbortSignal): Promise<ContactMessageItem[]> {
  const res = await request<{ items: ContactMessageItem[] }>('/contact/message?limit=100', {
    signal,
  })
  return res.items ?? []
}

export async function deleteContactMessage(id: number): Promise<void> {
  await request(`/contact/message/${id}`, { method: 'DELETE' })
}

export async function getSubscribersPage(params?: {
  page?: number
  limit?: number
  signal?: AbortSignal
}): Promise<{ items: SubscriberItem[]; total: number; page: number; limit: number }> {
  const page = params?.page ?? 1
  const limit = params?.limit ?? 25
  const sp = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  })
  const res = await request<{
    items?: SubscriberItem[]
    total?: number
    page?: number
    limit?: number
  }>(`/contact/subscribers?${sp.toString()}`, { signal: params?.signal })
  const items = res.items ?? []
  return {
    items,
    total: typeof res.total === 'number' ? res.total : items.length,
    page: res.page ?? page,
    limit: res.limit ?? limit,
  }
}

export async function getSubscribers(signal?: AbortSignal): Promise<SubscriberItem[]> {
  const res = await getSubscribersPage({ page: 1, limit: 200, signal })
  return res.items
}

export async function getAboutSettings(): Promise<AboutInfo | null> {
  const res = await request<{ data: AboutInfo }>('/about-settings')
  return res.data ?? null
}

export async function updateAboutSettings(
  payload: {
    title: string
    description: string
    content?: AboutPageContent | null
    image?: File | null
  },
): Promise<AboutInfo> {
  if (payload.image) {
    const formData = new FormData()
    formData.append('title', payload.title)
    formData.append('description', payload.description)
    if (payload.content !== undefined) {
      formData.append('content', JSON.stringify(payload.content))
    }
    formData.append('about_img', payload.image)
    const res = await request<{ data: AboutInfo }>('/about-settings', {
      method: 'PUT',
      body: formData,
    })
    return res.data
  }
  const res = await request<{ data: AboutInfo }>('/about-settings', {
    method: 'PUT',
    body: {
      title: payload.title,
      description: payload.description,
      ...(payload.content !== undefined ? { content: payload.content } : {}),
    },
  })
  return res.data
}

export async function deleteAboutImage(): Promise<void> {
  await request('/about-settings/image', { method: 'DELETE' })
}

export async function deleteAdminImage(fileId: number): Promise<void> {
  await request(`/image/${fileId}`, { method: 'DELETE' })
  invalidateStorefrontCaches()
}

export async function getSiteSettings(): Promise<SiteSettingsData | null> {
  const res = await request<{ data: SiteSettingsData }>('/site-settings')
  return res.data ?? null
}

export async function updateSiteLogo(file: File): Promise<SiteSettingsData> {
  const formData = new FormData()
  formData.append('logo_img', file)
  const res = await request<{ data: SiteSettingsData }>('/site-settings', {
    method: 'PUT',
    body: formData,
  })
  invalidateStorefrontCaches()
  return res.data
}

export async function deleteSiteLogo(): Promise<void> {
  await request('/site-settings/logo', { method: 'DELETE' })
  invalidateStorefrontCaches()
}

export async function updateSiteImage(
  slot: SiteImageSlot,
  file: File,
): Promise<SiteSettingsData> {
  const formData = new FormData()
  formData.append(slot, file)
  const res = await request<{ data: SiteSettingsData }>('/site-settings', {
    method: 'PUT',
    body: formData,
  })
  invalidateStorefrontCaches()
  return res.data
}

export async function deleteSiteImage(slot: SiteImageSlot): Promise<void> {
  await request(`/site-settings/image/${slot}`, { method: 'DELETE' })
  invalidateStorefrontCaches()
}

/* ─────────────────────────── Notification Integrations (Telegram / WhatsApp) ─────────────────────────── */

export interface AdminNotificationSettings {
  adminBaseUrl: string
  telegram: {
    enabled: boolean
    botTokenConfigured: boolean
    botTokenMask: string
    chatId: string
  }
  whatsapp: {
    enabled: boolean
    provider: 'callmebot' | 'meta'
    callmebotPhone: string
    callmebotApiKeyConfigured: boolean
    callmebotApiKeyMask: string
    phoneNumberId: string
    accessTokenConfigured: boolean
    accessTokenMask: string
    recipientPhone: string
  }
}

export interface UpdateNotificationSettingsPayload {
  adminBaseUrl?: string
  telegram?: {
    enabled?: boolean
    botToken?: string
    clearBotToken?: boolean
    chatId?: string
  }
  whatsapp?: {
    enabled?: boolean
    provider?: 'callmebot' | 'meta'
    callmebotPhone?: string
    callmebotApiKey?: string
    clearCallmebotApiKey?: boolean
    phoneNumberId?: string
    accessToken?: string
    clearAccessToken?: boolean
    recipientPhone?: string
  }
}

export async function getNotificationSettings(): Promise<AdminNotificationSettings> {
  const res = await request<{ data: AdminNotificationSettings }>('/site-settings/notifications')
  return res.data
}

export async function updateNotificationSettings(
  payload: UpdateNotificationSettingsPayload,
): Promise<AdminNotificationSettings> {
  const res = await request<{ data: AdminNotificationSettings }>('/site-settings/notifications', {
    method: 'PUT',
    body: payload,
  })
  return res.data
}

export async function testNotificationChannel(
  channel: 'telegram' | 'whatsapp',
): Promise<{ message: string }> {
  const res = await request<{ message?: string }>('/site-settings/notifications/test', {
    method: 'POST',
    body: { channel },
  })
  return { message: res.message || 'Թեստային հաղորդագրությունը ուղարկվեց' }
}
