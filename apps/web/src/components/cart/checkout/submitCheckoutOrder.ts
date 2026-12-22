import type { useShopActions } from '~/hooks/useShopStore'
import { createOrderApi } from '~/services/orderService'
import { shopStore } from '~/store/shopStore'
import type { OrderRecord } from '~/types/shop'
import {
  generateIdempotencyKey,
  hashIdempotencyPayload,
  readPersistedIdempotency,
  writePersistedIdempotency,
  type PersistedIdempotencyEntry,
} from '~/utils/idempotency'
import { buildLiveOrderItems, type PendingOrderPayload } from './types'

interface SubmitCheckoutOrderParams {
  pendingOrder: PendingOrderPayload
  website: string
  turnstileToken: string | null
  idempotencyKeyRef: { current: PersistedIdempotencyEntry | null }
  placeOrder: ReturnType<typeof useShopActions>['placeOrder']
}

export type SubmitCheckoutOrderResult =
  | { status: 'success'; order: OrderRecord }
  | { status: 'noop' }
  | { status: 'network_error'; message: string }
  | {
      status: 'api_error'
      message: string
      refreshedOrder: PendingOrderPayload | null
      cartEmpty: boolean
    }
  | { status: 'unexpected_error'; message: string }

export async function submitCheckoutOrder({
  pendingOrder,
  website,
  turnstileToken,
  idempotencyKeyRef,
  placeOrder,
}: SubmitCheckoutOrderParams): Promise<SubmitCheckoutOrderResult> {
  try {
    const signaturePayload = {
      customerName: pendingOrder.customerName,
      phone: pendingOrder.phone,
      address: pendingOrder.address,
      deliveryDistrict: pendingOrder.deliveryDistrict,
      payment: pendingOrder.payment,
      notes: pendingOrder.notes ?? '',
      location: pendingOrder.location
        ? { lat: pendingOrder.location.lat, lng: pendingOrder.location.lng }
        : null,
      items: pendingOrder.items,
    }
    const digest = await hashIdempotencyPayload(signaturePayload)
    const existingEntry = idempotencyKeyRef.current ?? readPersistedIdempotency()
    const idempotencyKey =
      existingEntry?.digest === digest ? existingEntry.key : generateIdempotencyKey()
    const nextEntry: PersistedIdempotencyEntry = { digest, key: idempotencyKey }
    idempotencyKeyRef.current = nextEntry
    writePersistedIdempotency(nextEntry)

    const apiRes = await createOrderApi({
      idempotencyKey,
      customerName: pendingOrder.customerName,
      phone: pendingOrder.phone,
      address: pendingOrder.address,
      deliveryDistrict: pendingOrder.deliveryDistrict,
      payment: pendingOrder.payment,
      ...(pendingOrder.notes ? { notes: pendingOrder.notes } : {}),
      ...(pendingOrder.location ? { location: pendingOrder.location } : {}),
      ...(website ? { website } : {}),
      ...(turnstileToken ? { turnstileToken } : {}),
      items: pendingOrder.items,
    })

    if (!apiRes) {
      return {
        status: 'network_error',
        message: 'Չհաջողվեց կապ հաստատել սերվերի հետ։ Խնդրում ենք կրկին փորձել։',
      }
    }

    if (!apiRes.ok) {
      await shopStore.syncCartFromServer({ force: true })
      const latest = shopStore.getSnapshot()
      const { items: refreshedItems, totalItemsCount: refreshedCount } = buildLiveOrderItems(
        latest.cart,
        latest.stockOverrides,
      )
      if (refreshedItems.length === 0) {
        return {
          status: 'api_error',
          message: apiRes.message,
          refreshedOrder: null,
          cartEmpty: true,
        }
      }
      return {
        status: 'api_error',
        message: apiRes.message,
        refreshedOrder: {
          ...pendingOrder,
          items: refreshedItems,
          totalItemsCount: refreshedCount,
          subtotal: latest.totals.cartSubtotal,
          deliveryFee: latest.totals.deliveryFee,
          total: latest.totals.cartTotal,
        },
        cartEmpty: false,
      }
    }

    const order = placeOrder({
      orderId: apiRes.orderNumber,
      customerName: pendingOrder.customerName,
      phone: pendingOrder.phone,
      address: pendingOrder.address,
      location: pendingOrder.location,
      payment: pendingOrder.payment,
      notes: pendingOrder.notes ?? null,
      total: apiRes.total,
      status: apiRes.status,
      deliveryTimeframe: apiRes.deliveryTimeframe,
      orderedItems: pendingOrder.items,
    })
    if (!order) return { status: 'noop' }

    idempotencyKeyRef.current = null
    writePersistedIdempotency(null)
    return { status: 'success', order }
  } catch {
    return {
      status: 'unexpected_error',
      message: 'Տեղի ունեցավ սխալ։ Խնդրում ենք կրկին փորձել։',
    }
  }
}
