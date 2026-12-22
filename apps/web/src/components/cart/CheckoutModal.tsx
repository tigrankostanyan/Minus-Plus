import { useEffect, useReducer, useRef, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react'
import { ModalDialog } from '~/components/common/ModalDialog'
import {
  PAYMENT_METHOD_OPTIONS,
  getPaymentMethodLabel,
} from '~/constants/orders'
import { useStoreConfig } from '~/context/StoreConfigContext'
import {
  useCartItems,
  useCartTotals,
  useDeliveryDistrict,
  useShopActions,
  useShopSelector,
} from '~/hooks/useShopStore'
import { createOrderApi } from '~/services/orderService'
import { shopStore } from '~/store/shopStore'
import type { CheckoutPaymentMethod, OrderLocation, OrderRecord } from '~/types/shop'
import { formatDram, getMaxPackQuantity } from '~/utils/format'
import { getLineStockUnits } from '~/utils/cartHelpers'
import { useDeviceLocation } from '~/store/deviceLocationStore'
import { buildOsmEmbedUrl, requestCurrentLocation } from '~/utils/geolocation'
import {
  generateIdempotencyKey,
  hashIdempotencyPayload,
  readPersistedIdempotency,
  writePersistedIdempotency,
  type PersistedIdempotencyEntry,
} from '~/utils/idempotency'
import { TurnstileWidget } from '~/components/cart/TurnstileWidget'
import {
  INITIAL_TURNSTILE_STATE,
  resolveTurnstileCheckoutConfig,
  turnstileReducer,
} from '~/utils/turnstile'
import { isValidArmenianPhone, PHONE_ERROR_MESSAGE } from '~/utils/phone'
import { getSafeMapsUrl } from '~/utils/safeHtml'
import { getEffectiveStock } from '~/utils/stockStorage'

interface CheckoutModalProps {
  open: boolean
  onClose: () => void
}

type CheckoutField = 'name' | 'phone' | 'address'
type FieldErrors = Partial<Record<CheckoutField, string>>

function buildLiveOrderItems(
  cartItems: ReturnType<typeof useCartItems>,
  overrides: Record<string, number>,
): { items: PendingOrderPayload['items']; totalItemsCount: number } {
  const activeItems: PendingOrderPayload['items'] = []
  let totalItemsCount = 0
  const remainingStockById = new Map<string, number>()

  for (const item of cartItems) {
    const pid = item.product.id
    const remaining = remainingStockById.has(pid)
      ? remainingStockById.get(pid)!
      : getEffectiveStock(pid, item.product.stock, overrides)
    const effectiveQty = Math.min(
      item.quantity,
      getMaxPackQuantity(remaining, item.product.unit, item.product.packOptions, item.selectedPack),
    )
    if (effectiveQty <= 0) continue
    remainingStockById.set(
      pid,
      Math.max(0, remaining - getLineStockUnits(item.product, item.selectedPack, effectiveQty)),
    )

    activeItems.push({
      productId: pid,
      selectedPack: item.selectedPack,
      quantity: effectiveQty,
    })
    totalItemsCount += effectiveQty
  }

  return { items: activeItems, totalItemsCount }
}

type PendingOrderPayload = {
  customerName: string
  phone: string
  address: string
  deliveryDistrict: string
  payment: CheckoutPaymentMethod
  notes?: string
  location?: OrderLocation
  items: Array<{ productId: string; selectedPack: string; quantity: number }>
  totalItemsCount: number
  subtotal: number
  deliveryFee: number
  total: number
}

const TURNSTILE_REQUIRED_ERROR = 'Խնդրում ենք անցնել անվտանգության ստուգումը։'
const TURNSTILE_EXPIRED_ERROR = 'Անվտանգության ստուգման ժամկետը լրացել է։ Խնդրում ենք կրկին հաստատել։'
const TURNSTILE_MISCONFIGURED_ERROR =
  'Անվտանգության ստուգումը ժամանակավորապես անհասանելի է։ Խնդրում ենք փորձել ավելի ուշ։'

function CheckoutModalContent({
  open,
  onClose,
  submitting,
  onSubmittingChange,
  onOrderCompleted,
  idempotencyKeyRef,
}: {
  open: boolean
  onClose: () => void
  submitting: boolean
  onSubmittingChange: (next: boolean) => void
  onOrderCompleted: () => void
  idempotencyKeyRef: { current: PersistedIdempotencyEntry | null }
}) {
  const cart = useCartItems()
  const { cartSubtotal, deliveryFee, cartTotal } = useCartTotals()
  const deliveryDistrict = useDeliveryDistrict()
  const deviceLoc = useDeviceLocation()
  const { contact, turnstileEnabled, turnstileSiteKey } = useStoreConfig()
  const turnstileConfig = resolveTurnstileCheckoutConfig({
    turnstileEnabled,
    turnstileSiteKey,
    envSiteKey: import.meta.env?.VITE_TURNSTILE_SITE_KEY as string | undefined,
  })
  const stockOverrides = useShopSelector((s) => s.stockOverrides)
  const { placeOrder } = useShopActions()

  const [step, setStep] = useState<'form' | 'confirm' | 'done'>('form')
  const [turnstileState, dispatchTurnstile] = useReducer(
    turnstileReducer,
    INITIAL_TURNSTILE_STATE,
  )
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState(
    () => deviceLoc.manualAddress || deviceLoc.location?.resolvedAddress || '',
  )
  const [notes, setNotes] = useState('')
  const [location, setLocation] = useState<OrderLocation | null>(() => deviceLoc.location)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [payment, setPayment] = useState<CheckoutPaymentMethod>('cash')
  const [website, setWebsite] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pendingOrder, setPendingOrder] = useState<PendingOrderPayload | null>(null)
  const [submittedOrder, setSubmittedOrder] = useState<OrderRecord | null>(null)

  const nameInputRef = useRef<HTMLInputElement>(null)
  const phoneInputRef = useRef<HTMLInputElement>(null)
  const addressInputRef = useRef<HTMLInputElement>(null)
  const locationAbortRef = useRef<AbortController | null>(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    return () => {
      locationAbortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!open) {
      dispatchTurnstile({ type: 'LEAVE_CONFIRM' })
    }
  }, [open])

  const clearFieldError = (field: CheckoutField) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const { [field]: _removed, ...rest } = prev
      return rest
    })
  }

  const handleDetectLocation = async () => {
    locationAbortRef.current?.abort()
    const controller = new AbortController()
    locationAbortRef.current = controller

    setLocating(true)
    setLocationError(null)
    setError(null)

    try {
      const result = await requestCurrentLocation(controller.signal)
      if (controller.signal.aborted) return

      if (result.ok) {
        setLocation(result.location)
        if (result.location.resolvedAddress) {
          setAddress(result.location.resolvedAddress)
          clearFieldError('address')
        }
      } else {
        setLocationError(result.error)
      }
    } finally {
      if (!controller.signal.aborted) {
        setLocating(false)
      }
    }
  }

  const handleClearLocation = () => {
    locationAbortRef.current?.abort()
    setLocation(null)
    setLocationError(null)
    setLocating(false)
  }

  const handleContinueToConfirm = (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return

    const trimmedName = name.trim()
    const trimmedPhone = phone.trim()
    const digits = trimmedPhone.replace(/\D/g, '')
    const trimmedAddress = address.trim()
    const finalAddress =
      trimmedAddress.length >= 4
        ? trimmedAddress
        : location
          ? location.resolvedAddress ||
            `${deliveryDistrict || contact?.defaultDeliveryDistrict || 'Ք․ Արթիկ'} (GPS: ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)})`
          : ''

    const errors: FieldErrors = {}
    if (trimmedName.length < 2) {
      errors.name = 'Մուտքագրեք Անուն Ազգանուն (առնվազն 2 նիշ)'
    }
    if (!isValidArmenianPhone(trimmedPhone)) {
      errors.phone = PHONE_ERROR_MESSAGE
    }
    if (finalAddress.length < 4 || finalAddress.endsWith(',')) {
      errors.address = 'Մուտքագրեք առաքման հասցեն (առնվազն 4 նիշ)'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setError(null)
      if (errors.name) nameInputRef.current?.focus()
      else if (errors.phone) phoneInputRef.current?.focus()
      else addressInputRef.current?.focus()
      return
    }

    setFieldErrors({})

    const { items: activeItems, totalItemsCount } = buildLiveOrderItems(cart, stockOverrides)

    if (activeItems.length === 0) {
      setError('Պատվերի համար առկա ապրանքներ չկան')
      return
    }

    const trimmedNotes = notes.trim()
    setPendingOrder({
      customerName: trimmedName,
      phone: trimmedPhone,
      address: finalAddress,
      deliveryDistrict: deliveryDistrict || contact?.defaultDeliveryDistrict || 'Ք․ Արթիկ',
      payment,
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
      ...(location ? { location } : {}),
      items: activeItems,
      totalItemsCount,
      subtotal: cartSubtotal,
      deliveryFee,
      total: cartTotal,
    })
    setError(null)
    dispatchTurnstile({ type: 'ENTER_CONFIRM' })
    setStep('confirm')
  }

  const handleInstantPlaceOrder = async () => {
    if (submitting || submittingRef.current) return
    if (!pendingOrder) {
      dispatchTurnstile({ type: 'LEAVE_CONFIRM' })
      setStep('form')
      return
    }

    if (turnstileConfig.misconfigured) {
      setError(TURNSTILE_MISCONFIGURED_ERROR)
      return
    }

    if (turnstileConfig.required && !turnstileState.token) {
      setError(
        turnstileState.status === 'expired' ? TURNSTILE_EXPIRED_ERROR : TURNSTILE_REQUIRED_ERROR,
      )
      return
    }

    submittingRef.current = true
    setError(null)
    onSubmittingChange(true)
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
        ...(turnstileState.token ? { turnstileToken: turnstileState.token } : {}),
        items: pendingOrder.items,
      })

      if (!apiRes) {
        setError('Չհաջողվեց կապ հաստատել սերվերի հետ։ Խնդրում ենք կրկին փորձել։')
        if (turnstileConfig.required) {
          dispatchTurnstile({ type: 'SUBMIT_FAILED' })
        }
        return
      }
      if (!apiRes.ok) {
        setError(apiRes.message)
        if (turnstileConfig.required) {
          dispatchTurnstile({ type: 'SUBMIT_FAILED' })
        }
        await shopStore.syncCartFromServer({ force: true })
        const latest = shopStore.getSnapshot()
        const { items: refreshedItems, totalItemsCount: refreshedCount } = buildLiveOrderItems(
          latest.cart,
          latest.stockOverrides,
        )
        if (refreshedItems.length === 0) {
          setPendingOrder(null)
          dispatchTurnstile({ type: 'LEAVE_CONFIRM' })
          setStep('form')
        } else {
          setPendingOrder((prev) =>
            prev
              ? {
                  ...prev,
                  items: refreshedItems,
                  totalItemsCount: refreshedCount,
                  subtotal: latest.totals.cartSubtotal,
                  deliveryFee: latest.totals.deliveryFee,
                  total: latest.totals.cartTotal,
                }
              : null,
          )
        }
        return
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
      if (!order) return

      idempotencyKeyRef.current = null
      writePersistedIdempotency(null)
      dispatchTurnstile({ type: 'LEAVE_CONFIRM' })
      setPendingOrder(null)
      setSubmittedOrder(order)
      setStep('done')
      onOrderCompleted()
    } catch {
      setError('Տեղի ունեցավ սխալ։ Խնդրում ենք կրկին փորձել։')
      if (turnstileConfig.required) {
        dispatchTurnstile({ type: 'SUBMIT_FAILED' })
      }
    } finally {
      submittingRef.current = false
      onSubmittingChange(false)
    }
  }

  const canContinue =
    name.trim().length >= 2 &&
    isValidArmenianPhone(phone) &&
    (address.trim().length >= 4 || Boolean(location))

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-[10px] bg-white shadow-2xl sm:max-h-[90dvh]"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#F0F4F2] px-4 py-3.5 sm:px-6 sm:py-4">
        <h3 id="checkout-modal-title" className="text-base font-extrabold text-[#253D4E] sm:text-xl">
          {step === 'done'
            ? 'Պատվերը գրանցված է'
            : step === 'confirm'
              ? 'Պատվերի հաստատում'
              : 'Պատվերի ձևակերպում'}
        </h3>
        <button
          type="button"
          disabled={submitting}
          onClick={onClose}
          aria-label="Փակել"
          className="shrink-0 rounded-[8px] p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-[#253D4E] disabled:pointer-events-none disabled:opacity-40"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="pm-thin-scroll flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
        {step === 'done' && submittedOrder ? (
          <div className="space-y-4 py-2 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-[#0E9F5A]" />
            <div>
              <p className="text-xs font-bold tracking-wide text-[#47525A] uppercase">
                Պատվերի համար
              </p>
              <p className="mt-1 inline-block rounded-[8px] bg-[#DEF9EC] px-3.5 py-1 text-lg font-extrabold text-[#0E9F5A]">
                #{submittedOrder.id}
              </p>
            </div>

            <p className="text-xs leading-relaxed text-[#47525A]">
              Շնորհակալություն պատվերի համար։ Ձեր պատվերը հաջողությամբ գրանցվել է, մեր աշխատակիցը շուտով կապ կհաստատի Ձեզ հետ։
            </p>

            <div className="space-y-1.5 rounded-[10px] border border-[#ECECEC] bg-[#F8FAF9] px-3.5 py-3 text-left text-xs text-[#4B5862]">
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-[#253D4E]">Առաքման հասցե՝</span>
                <span className="text-right">{submittedOrder.address}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-[#253D4E]">Վճարման եղանակ՝</span>
                <span>{getPaymentMethodLabel(submittedOrder.payment)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-[#E6ECE9] pt-2">
                <span className="font-bold text-[#253D4E]">Ընդամենը՝</span>
                <strong className="text-sm text-[#0E9F5A]">
                  {formatDram(submittedOrder.total)}
                </strong>
              </div>
            </div>

            {submittedOrder.location && (
              <div className="rounded-[10px] border border-[#BCE3C9] bg-[#F3FBF7] p-3 text-center">
                <p className="text-xs font-bold text-[#0E9F5A]">
                  Ճշգրիտ GPS կոորդինատները կցված են պատվերին
                </p>
                {(() => {
                  const safeMapUrl = getSafeMapsUrl(
                    submittedOrder.location.mapsUrl,
                    submittedOrder.location.lat,
                    submittedOrder.location.lng,
                  )
                  return safeMapUrl ? (
                    <a
                      href={safeMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 rounded-[8px] border border-[#BCE3C9] bg-white px-3 py-1.5 text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#DEF9EC]"
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>Դիտել առաքման կետը Google Maps-ում</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ) : null
                })()}
              </div>
            )}

            <div className="pt-1">
              <button
                type="button"
                onClick={onClose}
                className="btn-primary w-full rounded-[8px] py-3 text-sm"
              >
                Շարունակել գնումները
              </button>
            </div>
          </div>
        ) : step === 'confirm' && pendingOrder ? (
          <div className="space-y-4">
            <div className="rounded-[10px] border border-[#BCE3C9] bg-[#F3FBF7] p-4 text-center">
              <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-[8px] bg-[#DEF9EC] text-[#0E9F5A]">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <p className="text-xs font-semibold text-[#4B5862]">
                Ստուգեք Ձեր հեռախոսահամարը և պատվերի տվյալները
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-base font-extrabold text-[#253D4E]">
                <Phone className="h-4 w-4 text-[#0E9F5A]" />
                <span>{pendingOrder.phone}</span>
              </p>
            </div>

            <div className="space-y-2 rounded-[10px] border border-[#ECECEC] bg-[#F8FAF9] p-3.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#47525A]">Անուն Ազգանուն՝</span>
                <span className="text-right font-bold text-[#253D4E]">
                  {pendingOrder.customerName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#47525A]">Հեռախոսահամար՝</span>
                <span className="text-right font-bold text-[#253D4E]">{pendingOrder.phone}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#47525A]">Հասցե՝</span>
                <span className="text-right font-semibold text-[#253D4E]">
                  {pendingOrder.address}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#47525A]">Վճարում՝</span>
                <span className="font-bold text-[#0E9F5A]">
                  {getPaymentMethodLabel(pendingOrder.payment)}
                </span>
              </div>
              {pendingOrder.notes && (
                <div className="border-t border-[#E6ECE9] pt-2">
                  <span className="block text-[#47525A]">Նշում՝</span>
                  <p className="mt-0.5 font-medium text-[#253D4E]">{pendingOrder.notes}</p>
                </div>
              )}
            </div>

            <div className="space-y-1.5 rounded-[10px] border border-[#ECECEC] bg-white p-3.5 text-xs">
              <div className="flex justify-between text-[#47525A]">
                <span>Ապրանքներ ({pendingOrder.totalItemsCount} հատ)՝</span>
                <span className="font-semibold text-[#253D4E]">
                  {formatDram(pendingOrder.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#47525A]">
                <span>Առաքում՝</span>
                <span className="font-semibold text-[#253D4E]">
                  {pendingOrder.deliveryFee > 0 ? formatDram(pendingOrder.deliveryFee) : 'Անվճար'}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#ECECEC] pt-2 text-sm font-extrabold text-[#253D4E]">
                <span>Ընդամենը՝</span>
                <span className="text-[#0E9F5A]">{formatDram(pendingOrder.total)}</span>
              </div>
            </div>

            {turnstileConfig.siteKey && (
              <TurnstileWidget
                siteKey={turnstileConfig.siteKey}
                resetKey={turnstileState.resetKey}
                onToken={(token) => {
                  if (token) {
                    dispatchTurnstile({ type: 'TOKEN_RECEIVED', token })
                    setError((prev) =>
                      prev === TURNSTILE_REQUIRED_ERROR || prev === TURNSTILE_EXPIRED_ERROR
                        ? null
                        : prev,
                    )
                  } else {
                    dispatchTurnstile({ type: 'WIDGET_ERROR' })
                  }
                }}
                onExpire={() => {
                  dispatchTurnstile({ type: 'TOKEN_EXPIRED' })
                  setError(TURNSTILE_EXPIRED_ERROR)
                }}
                onError={() => {
                  dispatchTurnstile({ type: 'WIDGET_ERROR' })
                }}
              />
            )}

            {turnstileConfig.misconfigured && !error && (
              <p
                role="alert"
                className="rounded-[8px] bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-800"
              >
                {TURNSTILE_MISCONFIGURED_ERROR}
              </p>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-[8px] bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700"
              >
                {error}
              </p>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  dispatchTurnstile({ type: 'LEAVE_CONFIRM' })
                  setStep('form')
                  setError(null)
                }}
                className="btn-milk inline-flex items-center justify-center gap-1.5 rounded-[8px] px-4 py-3 text-xs disabled:opacity-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Փոխել</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleInstantPlaceOrder()}
                className="btn-primary flex-1 rounded-[8px] py-3 text-sm disabled:cursor-wait disabled:opacity-75"
              >
                {submitting ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Գրանցվում է...</span>
                  </span>
                ) : (
                  'Հաստատել պատվերը'
                )}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleContinueToConfirm} noValidate className="space-y-4">
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="hidden"
            />

            <div>
              <label htmlFor="checkout-name" className="mb-1 block text-xs font-bold text-[#253D4E]">
                Անուն Ազգանուն *
              </label>
              <input
                ref={nameInputRef}
                id="checkout-name"
                name="full_name"
                type="text"
                autoComplete="name"
                required
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? 'checkout-name-error' : undefined}
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  clearFieldError('name')
                }}
                placeholder="Արամ Սարգսյան"
                className="input-field"
              />
              {fieldErrors.name && (
                <p id="checkout-name-error" role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="checkout-phone" className="mb-1 block text-xs font-bold text-[#253D4E]">
                Հեռախոսահամար *
              </label>
              <input
                ref={phoneInputRef}
                id="checkout-phone"
                name="phone_number"
                type="tel"
                autoComplete="tel"
                required
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? 'checkout-phone-error' : undefined}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value)
                  clearFieldError('phone')
                }}
                placeholder="091 00 00 00"
                className="input-field"
              />
              {fieldErrors.phone && (
                <p id="checkout-phone-error" role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
                  {fieldErrors.phone}
                </p>
              )}
              {!fieldErrors.phone && phone.trim() !== '' && !isValidArmenianPhone(phone) && (
                <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
                  Մուտքագրեք վավեր հեռախոսահամար
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="checkout-address" className="block text-xs font-bold text-[#253D4E]">
                  Առաքման հասցե *
                </label>
                {!location && (
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={locating}
                    className="inline-flex items-center gap-1 rounded-[6px] bg-[#DEF9EC] px-2.5 py-1 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#BCE3C9] disabled:opacity-60"
                  >
                    {locating ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <LocateFixed className="h-3 w-3" />
                    )}
                    <span>{locating ? 'Որոշվում է...' : 'Որոշել GPS-ով'}</span>
                  </button>
                )}
              </div>

              <input
                ref={addressInputRef}
                id="checkout-address"
                name="address"
                type="text"
                autoComplete="street-address"
                required
                aria-invalid={Boolean(fieldErrors.address)}
                aria-describedby={fieldErrors.address ? 'checkout-address-error' : undefined}
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value)
                  clearFieldError('address')
                }}
                placeholder="Օրինակ՝ Ք. Արթիկ, Աբովյան փող. 12, բն. 5"
                className="input-field"
              />
              {fieldErrors.address && (
                <p id="checkout-address-error" role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
                  {fieldErrors.address}
                </p>
              )}

              {locationError && (
                <p className="rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                  {locationError}
                </p>
              )}

              {location && (
                <div className="space-y-2 rounded-[10px] border border-[#BCE3C9] bg-[#F3FBF7] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#DEF9EC] px-2 py-0.5 text-[11px] font-bold text-[#0E9F5A]">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span>GPS կոորդինատները կցված են</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleDetectLocation}
                        disabled={locating}
                        aria-label="Թարմացնել գտնվելու վայրը"
                        className="rounded-[6px] p-1 text-[#0E9F5A] hover:bg-[#DEF9EC]"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={handleClearLocation}
                        aria-label="Հեռացնել գտնվելու վայրը"
                        className="rounded-[6px] p-1 text-[#47525A] hover:bg-white hover:text-rose-500"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <iframe
                    title="Առաքման վայրը քարտեզում"
                    src={buildOsmEmbedUrl(location.lat, location.lng)}
                    loading="lazy"
                    className="h-28 w-full rounded-[8px] border border-[#BCE3C9]/80 bg-white"
                  />
                </div>
              )}
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-bold text-[#253D4E]">
                Վճարման եղանակ
              </span>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHOD_OPTIONS.map((opt) => {
                  const selected = payment === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPayment(opt.value)}
                      className={`rounded-[8px] border px-2.5 py-2.5 text-center text-xs font-bold transition-colors ${
                        selected
                          ? 'border-[#1FD37F] bg-[#DEF9EC] text-[#0E9F5A]'
                          : 'border-[#ECECEC] bg-white text-[#47525A] hover:border-[#BCE3C9] hover:text-[#253D4E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label htmlFor="checkout-notes" className="mb-1 block text-xs font-bold text-[#253D4E]">
                Նշումներ (ոչ պարտադիր)
              </label>
              <textarea
                id="checkout-notes"
                name="notes"
                rows={2}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Մուտք, հարկ, դոմոֆոն կամ այլ մանրամասներ..."
                className="input-field resize-none"
              />
            </div>

            {turnstileConfig.siteKey && (
              <TurnstileWidget
                siteKey={turnstileConfig.siteKey}
                resetKey={turnstileState.resetKey}
                onToken={(token) => {
                  if (token) {
                    dispatchTurnstile({ type: 'TOKEN_RECEIVED', token })
                    setError((prev) =>
                      prev === TURNSTILE_REQUIRED_ERROR || prev === TURNSTILE_EXPIRED_ERROR
                        ? null
                        : prev,
                    )
                  } else {
                    dispatchTurnstile({ type: 'WIDGET_ERROR' })
                  }
                }}
                onExpire={() => {
                  dispatchTurnstile({ type: 'TOKEN_EXPIRED' })
                  setError(TURNSTILE_EXPIRED_ERROR)
                }}
                onError={() => {
                  dispatchTurnstile({ type: 'WIDGET_ERROR' })
                }}
              />
            )}

            {turnstileConfig.misconfigured && !error && (
              <p
                role="alert"
                className="rounded-[8px] bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-800"
              >
                {TURNSTILE_MISCONFIGURED_ERROR}
              </p>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-[8px] bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
              >
                {error}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-[#ECECEC] pt-3 text-sm font-extrabold">
              <span>Ընդամենը՝</span>
              <span className="shrink-0 whitespace-nowrap text-[#0E9F5A]">
                {formatDram(cartTotal)}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting || !canContinue}
              className="btn-primary w-full rounded-[8px] py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              Շարունակել
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

export function CheckoutModal({ open, onClose }: CheckoutModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const [sessionKey, setSessionKey] = useState(0)
  const [prevOpen, setPrevOpen] = useState(open)
  const completedRef = useRef(false)
  const idempotencyKeyRef = useRef<PersistedIdempotencyEntry | null>(null)

  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open && completedRef.current) {
      completedRef.current = false
      setSessionKey((k) => k + 1)
    }
  }

  return (
    <ModalDialog
      open={open}
      disableClose={submitting}
      onClose={onClose}
      ariaLabelledBy="checkout-modal-title"
    >
      <CheckoutModalContent
        key={sessionKey}
        open={open}
        onClose={onClose}
        submitting={submitting}
        onSubmittingChange={setSubmitting}
        onOrderCompleted={() => {
          completedRef.current = true
        }}
        idempotencyKeyRef={idempotencyKeyRef}
      />
    </ModalDialog>
  )
}
