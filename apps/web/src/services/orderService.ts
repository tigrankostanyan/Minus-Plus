import { normalizeOrderStatus } from '~/constants/orders'
import {
  API_BASE,
  createTimeoutSignal,
  ensureCsrfToken,
  fetchCsrfToken,
} from '~/lib/httpClient'
import type {
  CheckoutPaymentMethod,
  OrderLocation,
  OrderStatus,
} from '~/types/shop'

export async function getCsrfToken(): Promise<string | null> {
  return ensureCsrfToken(6000)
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
  expectedDeliveryFee?: number
  expectedDeliveryDistanceKm?: number
  payment: CheckoutPaymentMethod
  notes?: string
  deliveryTimeframe?: string
  location?: OrderLocation
  website?: string
  turnstileToken?: string
  items: Array<{
    productId: string
    selectedPack: string
    quantity: number
    variantId?: string
  }>
}

export type CreateOrderApiResult =
  | {
      ok: true
      orderNumber: string
      address?: string
      deliveryDistrict?: string
      subtotal?: number
      deliveryFee?: number
      deliveryDistanceKm?: number
      deliveryFeePerKm?: number | null
      deliveryDistanceSource?: 'road' | 'estimate' | 'direct' | null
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
      address?: string
      deliveryDistrict?: string
      subtotal?: number
      deliveryFee?: number
      deliveryDistanceKm?: number
      deliveryFeePerKm?: number | null
      deliveryDistanceSource?: 'road' | 'estimate' | 'direct' | null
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
      ...(typeof data.order.address === 'string' ? { address: data.order.address } : {}),
      ...(typeof data.order.deliveryDistrict === 'string'
        ? { deliveryDistrict: data.order.deliveryDistrict }
        : {}),
      ...(typeof data.order.subtotal === 'number' ? { subtotal: data.order.subtotal } : {}),
      ...(typeof data.order.deliveryFee === 'number' ? { deliveryFee: data.order.deliveryFee } : {}),
      ...(data.order.deliveryDistanceKm !== undefined &&
      data.order.deliveryDistanceKm !== null &&
      Number.isFinite(Number(data.order.deliveryDistanceKm))
        ? { deliveryDistanceKm: Number(data.order.deliveryDistanceKm) }
        : {}),
      ...(data.order.deliveryFeePerKm !== undefined &&
      data.order.deliveryFeePerKm !== null &&
      Number.isFinite(Number(data.order.deliveryFeePerKm))
        ? { deliveryFeePerKm: Number(data.order.deliveryFeePerKm) }
        : {}),
      ...(data.order.deliveryDistanceSource === 'road' ||
      data.order.deliveryDistanceSource === 'estimate' ||
      data.order.deliveryDistanceSource === 'direct'
        ? { deliveryDistanceSource: data.order.deliveryDistanceSource }
        : {}),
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
