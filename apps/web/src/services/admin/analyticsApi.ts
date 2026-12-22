import { request } from './client'
import type { CustomerSummary, DashboardAnalyticsResponse } from './types'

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
