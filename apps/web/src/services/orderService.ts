import { normalizeOrderStatus } from '~/constants/orders'
import type {
  CheckoutPaymentMethod,
  OrderLocation,
  OrderStatus,
} from '~/types/shop'

const API_BASE = '/api/v1'
const CSRF_COOKIE_NAME = '_csrf'
// Server CSRF TTL is 60 min; proactively refresh if older than 50 min to avoid 403s
const CSRF_FRESH_WINDOW_MS = 50 * 60 * 1000

function isFreshCsrfToken(token: string | null): token is string {
  if (!token) return false
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const issuedAt = Number.parseInt(parts[1], 36)
  if (!Number.isFinite(issuedAt)) return false
  const ageMs = Date.now() - issuedAt
  return ageMs >= -60_000 && ageMs < CSRF_FRESH_WINDOW_MS
}

function createTimeoutSignal(timeoutMs: number): {
  signal: AbortSignal
  cleanup: () => void
} {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return {
      signal: AbortSignal.timeout(timeoutMs),
      cleanup: () => {},
    }
  }
  const controller = new AbortController()
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs)
  return {
    signal: controller.signal,
    cleanup: () => globalThis.clearTimeout(timer),
  }
}

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${CSRF_COOKIE_NAME}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return null
}

let inFlightCsrfPromise: Promise<string | null> | null = null

async function fetchCsrfToken(): Promise<string | null> {
  if (inFlightCsrfPromise) return inFlightCsrfPromise
  inFlightCsrfPromise = (async () => {
    const { signal, cleanup } = createTimeoutSignal(6000)
    try {
      const res = await fetch(`${API_BASE}/user/csrf-token`, {
        method: 'GET',
        credentials: 'include',
        signal,
      })
      if (!res.ok) return null
      const data = (await res.json()) as { csrfToken?: string }
      return data.csrfToken || readCsrfCookie()
    } catch {
      return null
    } finally {
      cleanup()
      inFlightCsrfPromise = null
    }
  })()
  return inFlightCsrfPromise
}

export async function getCsrfToken(): Promise<string | null> {
  const existing = readCsrfCookie()
  if (isFreshCsrfToken(existing)) return existing
  return fetchCsrfToken()
}

export async function postWithCsrf<T>(
  path: string,
  body: unknown,
  timeoutMs = 8000,
): Promise<{ status: number; data: T | null } | null> {
  let cleanups: Array<() => void> = []
  try {
    let token = await getCsrfToken()
    if (!token) return null

    const req1 = createTimeoutSignal(timeoutMs)
    cleanups.push(req1.cleanup)
    let res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': token,
      },
      body: JSON.stringify(body),
      signal: req1.signal,
    })

    let data = (await res.json().catch(() => null)) as (T & {
      code?: string
      csrfToken?: string
    }) | null

    if (res.status === 403 && data?.code?.startsWith('CSRF')) {
      token = data.csrfToken || (await fetchCsrfToken())
      if (!token) return { status: res.status, data }
      const req2 = createTimeoutSignal(timeoutMs)
      cleanups.push(req2.cleanup)
      res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': token,
        },
        body: JSON.stringify(body),
        signal: req2.signal,
      })
      data = (await res.json().catch(() => null)) as (T & {
        code?: string
        csrfToken?: string
      }) | null
    }

    return { status: res.status, data }
  } catch {
    return null
  } finally {
    for (const fn of cleanups) fn()
  }
}

export interface CreateOrderApiInput {
  idempotencyKey: string
  customerName: string
  phone: string
  address: string
  deliveryDistrict: string
  payment: CheckoutPaymentMethod
  notes?: string
  location?: OrderLocation
  website?: string
  items: Array<{ productId: string; selectedPack: string; quantity: number }>
}

export type CreateOrderApiResult =
  | {
      ok: true
      orderNumber: string
      total: number
      status: OrderStatus
      deliveryTimeframe: string | null
    }
  | { ok: false; code?: string; message: string }

export async function createOrderApi(
  payload: CreateOrderApiInput,
): Promise<CreateOrderApiResult | null> {
  const result = await postWithCsrf<{
    status?: string
    code?: string
    message?: string
    order?: {
      orderNumber?: string
      total?: number
      status?: string
      deliveryTimeframe?: string | null
    }
  }>('/orders', payload, 25000)

  if (!result) return null
  const { status, data } = result

  if (status >= 200 && status < 300 && data?.order?.orderNumber) {
    return {
      ok: true,
      orderNumber: data.order.orderNumber,
      total: Number(data.order.total ?? 0),
      status: normalizeOrderStatus(String(data.order.status ?? 'PENDING_APPROVAL')),
      deliveryTimeframe:
        typeof data.order.deliveryTimeframe === 'string'
          ? data.order.deliveryTimeframe
          : null,
    }
  }

  return {
    ok: false,
    code: data?.code,
    message: data?.message || 'Պատվերի ձևակերպումը ձախողվեց։ Խնդրում ենք կրկին փորձել։',
  }
}

export type SubscribeNewsletterApiResult =
  | { ok: true; message: string }
  | { ok: false; message: string }

export async function subscribeNewsletterApi(
  email: string,
): Promise<SubscribeNewsletterApiResult | null> {
  const result = await postWithCsrf<{ status?: string; message?: string }>(
    '/contact/subscribe',
    { email },
  )
  if (!result) return null
  const { status, data } = result
  if (status >= 200 && status < 300) {
    return {
      ok: true,
      message: data?.message || 'Շնորհակալություն՝ դուք հաջողությամբ բաժանորդագրվեցիք',
    }
  }
  return {
    ok: false,
    message: data?.message || 'Չհաջողվեց բաժանորդագրվել։ Խնդրում ենք կրկին փորձել։',
  }
}

export interface SendContactMessagePayload {
  name: string
  lastname?: string
  email: string
  phone: string
  subject?: string
  message: string
}

export async function sendContactMessageApi(
  payload: SendContactMessagePayload,
): Promise<SubscribeNewsletterApiResult | null> {
  const result = await postWithCsrf<{ status?: string; message?: string }>(
    '/contact/message',
    payload,
  )
  if (!result) return null
  const { status, data } = result
  if (status >= 200 && status < 300) {
    return {
      ok: true,
      message: 'Ձեր հաղորդագրությունը հաջողությամբ ուղարկվեց։ Մենք կապ կհաստատենք ձեզ հետ։',
    }
  }
  return {
    ok: false,
    message: data?.message || 'Չհաջողվեց ուղարկել հաղորդագրությունը։ Խնդրում ենք ստուգել տվյալները։',
  }
}
