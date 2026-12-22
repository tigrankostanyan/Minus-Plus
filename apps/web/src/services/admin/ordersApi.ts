import { request } from './client'
import type { AdminOrder, OrderStatus, PaymentStatus } from './types'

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
