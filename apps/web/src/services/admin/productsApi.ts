import { request } from './client'
import type { AdminProduct } from './types'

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

export async function createProduct(
  payload: FormData | Record<string, unknown>,
): Promise<AdminProduct> {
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
