import type { useShopActions } from '~/hooks/useShopStore'
import { createOrderApi } from '~/services/orderService'
import { invalidateStorefrontCaches } from '~/services/product/cache'
import { fetchContact } from '~/services/product/siteApi'
import {
  getDeliverySelectionSeq,
  makeDeliveryQuoteKey,
  setDeliveryServerQuote,
} from '~/store/deliveryLocationStore'
import { shopStore } from '~/store/shopStore'
import type { OrderRecord } from '~/types/shop'
import { fetchServerDeliveryQuote } from '~/utils/deliveryDistance'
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
      deliveryTimeframe: pendingOrder.deliveryTimeframe ?? '',
      deliveryFee: pendingOrder.deliveryFee,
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
      ...(pendingOrder.deliveryDistanceKm !== undefined
        ? { expectedDeliveryDistanceKm: pendingOrder.deliveryDistanceKm }
        : {}),
      payment: pendingOrder.payment,
      ...(pendingOrder.notes ? { notes: pendingOrder.notes } : {}),
      ...(pendingOrder.deliveryTimeframe
        ? { deliveryTimeframe: pendingOrder.deliveryTimeframe }
        : {}),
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
      const {
        items: refreshedItems,
        displayItems: refreshedDisplayItems,
        totalItemsCount: refreshedCount,
      } = buildLiveOrderItems(latest.cart, latest.stockOverrides)
      if (refreshedItems.length === 0) {
        return {
          status: 'api_error',
          message: apiRes.message,
          refreshedOrder: null,
          cartEmpty: true,
        }
      }
      const refreshedQuoteRes = pendingOrder.location
        ? await fetchServerDeliveryQuote({
            lat: pendingOrder.location.lat,
            lng: pendingOrder.location.lng,
            subtotal: latest.totals.cartSubtotal,
          })
        : null
      if (refreshedQuoteRes && !refreshedQuoteRes.ok) {
        return {
          status: 'api_error',
          message: apiRes.message,
          refreshedOrder: null,
          cartEmpty: false,
          returnToForm: true,
        }
      }
      if (refreshedQuoteRes?.ok && pendingOrder.location) {
        setDeliveryServerQuote(getDeliverySelectionSeq(), {
          key: makeDeliveryQuoteKey(pendingOrder.location.lat, pendingOrder.location.lng),
          storeKey: makeDeliveryQuoteKey(
            refreshedQuoteRes.quote.storeLat,
            refreshedQuoteRes.quote.storeLng,
          ),
          distanceKm: refreshedQuoteRes.quote.distanceKm,
          feePerKm: refreshedQuoteRes.quote.feePerKm,
          rawDeliveryFee: refreshedQuoteRes.quote.rawDeliveryFee,
          deliveryFee: refreshedQuoteRes.quote.deliveryFee,
          isFree: refreshedQuoteRes.quote.isFree,
          freeDeliveryThreshold: refreshedQuoteRes.quote.freeDeliveryThreshold,
          freeDeliveryMaxKm: refreshedQuoteRes.quote.freeDeliveryMaxKm,
          maxDeliveryDistanceKm: refreshedQuoteRes.quote.maxDeliveryDistanceKm,
          source: refreshedQuoteRes.quote.source,
        })
      }
      const nextDeliveryFee = refreshedQuoteRes?.ok
        ? refreshedQuoteRes.quote.deliveryFee
        : latest.totals.deliveryFee
      const nextTotal = Math.max(0, latest.totals.cartSubtotal + nextDeliveryFee)
      const priceChanged =
        nextDeliveryFee !== pendingOrder.deliveryFee ||
        nextTotal !== pendingOrder.total ||
        (refreshedQuoteRes?.ok &&
          refreshedQuoteRes.quote.distanceKm !== pendingOrder.deliveryDistanceKm)
      return {
        status: 'api_error',
        message: apiRes.message,
        refreshedOrder: {
          ...pendingOrder,
          deliveryFee: nextDeliveryFee,
          ...(refreshedQuoteRes?.ok
            ? {
                deliveryDistanceKm: refreshedQuoteRes.quote.distanceKm,
                deliveryFeePerKm: refreshedQuoteRes.quote.feePerKm,
                deliveryDistanceSource: refreshedQuoteRes.quote.source,
                isFreeDelivery: refreshedQuoteRes.quote.isFree,
              }
            : {}),
          priceChanged: Boolean(priceChanged),
          total: nextTotal,
          items: refreshedItems,
          displayItems: refreshedDisplayItems,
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
      deliveryDistanceKm: apiRes.deliveryDistanceKm ?? pendingOrder.deliveryDistanceKm,
      deliveryFeePerKm: apiRes.deliveryFeePerKm ?? pendingOrder.deliveryFeePerKm,
      deliveryDistanceSource:
        apiRes.deliveryDistanceSource ?? pendingOrder.deliveryDistanceSource,
      total: apiRes.total,
      status: apiRes.status,
      deliveryTimeframe: apiRes.deliveryTimeframe,
      orderedItems: pendingOrder.items,
      itemSummaries: pendingOrder.displayItems?.map((it) => ({
        productName: it.productName,
        selectedPack: it.selectedPack,
        variantLabel: it.variantLabel ?? null,
        variantColor: it.variantColor ?? null,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        lineTotal: it.lineTotal,
      })),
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
