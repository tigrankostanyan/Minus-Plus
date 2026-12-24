import type { useShopActions } from '~/hooks/useShopStore'
import { createOrderApi } from '~/services/orderService'
import { invalidateStorefrontCaches } from '~/services/product/cache'
import { fetchContact } from '~/services/product/siteApi'
import { shopStore } from '~/store/shopStore'
import type { OrderRecord } from '~/types/shop'
import { evaluateDeliveryQuote } from '~/utils/deliveryZones'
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
      returnToForm?: boolean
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
      expectedDeliveryFee: pendingOrder.deliveryFee,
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
      invalidateStorefrontCaches()
      const [, freshContact] = await Promise.all([
        shopStore.syncCartFromServer({ force: true }),
        fetchContact().catch(() => null),
      ])
      if (freshContact) {
        shopStore.configureFromContact(freshContact)
      }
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
      const refreshedQuote = freshContact
        ? evaluateDeliveryQuote({
            contact: freshContact,
            subtotal: latest.totals.cartSubtotal,
            selectedDistrict: pendingOrder.deliveryDistrict,
            address: pendingOrder.address,
            location: pendingOrder.location,
          })
        : null
      if (refreshedQuote && (refreshedQuote.status !== 'standard' || !refreshedQuote.canCheckout)) {
        return {
          status: 'api_error',
          message: apiRes.message,
          refreshedOrder: null,
          cartEmpty: false,
          returnToForm: true,
        }
      }
      return {
        status: 'api_error',
        message: apiRes.message,
        refreshedOrder: {
          ...pendingOrder,
          ...(refreshedQuote && refreshedQuote.status === 'standard'
            ? {
                deliveryDistrict: refreshedQuote.zone,
                address: refreshedQuote.cleanAddress || pendingOrder.address,
                deliveryFee: refreshedQuote.deliveryFee,
                total: refreshedQuote.total,
              }
            : {
                deliveryFee: latest.totals.deliveryFee,
                total: latest.totals.cartTotal,
              }),
          items: refreshedItems,
          totalItemsCount: refreshedCount,
          subtotal: latest.totals.cartSubtotal,
        },
        cartEmpty: false,
      }
    }

    const order = placeOrder({
      orderId: apiRes.orderNumber,
      customerName: pendingOrder.customerName,
      phone: pendingOrder.phone,
      address: apiRes.address ?? pendingOrder.address,
      deliveryDistrict: apiRes.deliveryDistrict ?? pendingOrder.deliveryDistrict,
      location: pendingOrder.location,
      payment: pendingOrder.payment,
      notes: pendingOrder.notes ?? null,
      subtotal: apiRes.subtotal ?? pendingOrder.subtotal,
      deliveryFee: apiRes.deliveryFee ?? pendingOrder.deliveryFee,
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
