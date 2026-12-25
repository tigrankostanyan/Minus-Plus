import { useEffect, useMemo, useReducer, useRef, useState, type FormEvent } from 'react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import {
  useCartItems,
  useCartTotals,
  useShopActions,
  useShopSelector,
} from '~/hooks/useShopStore'
import {
  resolveEffectiveDeliveryQuote,
  useDeliverySelection,
} from '~/store/deliveryLocationStore'
import type { CheckoutPaymentMethod, OrderRecord } from '~/types/shop'
import { composeOrderDeliveryAddress } from '~/utils/deliveryDistance'
import type { PersistedIdempotencyEntry } from '~/utils/idempotency'
import { isValidArmenianPhone } from '~/utils/phone'
import {
  INITIAL_TURNSTILE_STATE,
  resolveTurnstileCheckoutConfig,
  turnstileReducer,
} from '~/utils/turnstile'
import { getStoreWorkingStatus } from '~/utils/workingHours'
import { submitCheckoutOrder } from './submitCheckoutOrder'
import {
  buildLiveOrderItems,
  TURNSTILE_EXPIRED_ERROR,
  TURNSTILE_MISCONFIGURED_ERROR,
  TURNSTILE_REQUIRED_ERROR,
  validateCheckoutFields,
  type CheckoutField,
  type CheckoutStep,
  type FieldErrors,
  type PendingOrderPayload,
} from './types'

interface UseCheckoutFlowParams {
  open: boolean
  submitting: boolean
  onSubmittingChange: (next: boolean) => void
  onOrderCompleted: () => void
  idempotencyKeyRef: { current: PersistedIdempotencyEntry | null }
}

export function useCheckoutFlow({
  open,
  submitting,
  onSubmittingChange,
  onOrderCompleted,
  idempotencyKeyRef,
}: UseCheckoutFlowParams) {
  const cart = useCartItems()
  const { cartSubtotal } = useCartTotals()
  const { contact, turnstileEnabled, turnstileSiteKey } = useStoreConfig()
  const selection = useDeliverySelection()
  const turnstileConfig = resolveTurnstileCheckoutConfig({
    turnstileEnabled,
    turnstileSiteKey,
    envSiteKey: import.meta.env?.VITE_TURNSTILE_SITE_KEY as string | undefined,
  })
  const stockOverrides = useShopSelector((s) => s.stockOverrides)
  const { placeOrder } = useShopActions()

  const [step, setStep] = useState<CheckoutStep>('form')
  const [turnstileState, dispatchTurnstile] = useReducer(
    turnstileReducer,
    INITIAL_TURNSTILE_STATE,
  )
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [deliveryTimeframe, setDeliveryTimeframe] = useState('')
  const [payment, setPayment] = useState<CheckoutPaymentMethod>('cash')
  const [website, setWebsite] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pendingOrder, setPendingOrder] = useState<PendingOrderPayload | null>(null)
  const [submittedOrder, setSubmittedOrder] = useState<OrderRecord | null>(null)

  const storeStatus = useMemo(
    () => getStoreWorkingStatus(contact?.workingHours?.daily),
    [contact?.workingHours?.daily, open],
  )
  const requiresPreorder = !storeStatus.isOpenNow

  const nameInputRef = useRef<HTMLInputElement>(null)
  const phoneInputRef = useRef<HTMLInputElement>(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    if (!open) {
      dispatchTurnstile({ type: 'LEAVE_CONFIRM' })
    }
  }, [open])

  const clearFieldError = (field: CheckoutField) =>
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const { [field]: _removed, ...rest } = prev
      return rest
    })

  const effectiveQuote = resolveEffectiveDeliveryQuote({ location: selection.location, serverQuote: selection.serverQuote, contact, subtotal: cartSubtotal })

  const derivedDistrict =
    selection.location?.resolvedAddress?.split(',')[0]?.trim().slice(0, 100) ||
    selection.address.split(',')[0]?.trim().slice(0, 100) ||
    contact?.defaultDeliveryDistrict ||
    'Ք․ Արթիկ'

  const handleNameChange = (value: string) => { setName(value); clearFieldError('name') }
  const handlePhoneChange = (value: string) => { setPhone(value); clearFieldError('phone') }
  const handleDeliveryTimeframeChange = (value: string) => { setDeliveryTimeframe(value); clearFieldError('deliveryTimeframe') }

  const isWaitingForQuote = Boolean(selection.location) && !selection.quoteError && (selection.quoting || !effectiveQuote)

  const handleContinueToConfirm = (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (!selection.location) {
      setError('Խնդրում ենք նշել առաքման վայրը քարտեզի վրա։')
      return
    }
    if (selection.quoteError) {
      setError(selection.quoteError)
      return
    }
    if (selection.quoting || !effectiveQuote) {
      setError('Հաշվում ենք երթուղին… Խնդրում ենք սպասել մինչև հաշվարկի ավարտը։')
      return
    }

    const baseConfirmedAddress =
      selection.location.resolvedAddress?.trim() || selection.address.trim()
    const combinedAddress = composeOrderDeliveryAddress(
      baseConfirmedAddress,
      selection.addressDetails,
    )

    const { trimmedName, trimmedPhone, finalAddress, errors } = validateCheckoutFields({
      name,
      phone,
      address: combinedAddress,
      location: selection.location,
      fallbackDistrict: derivedDistrict,
    })

    if (requiresPreorder && !deliveryTimeframe.trim()) {
      errors.deliveryTimeframe = 'Խնդրում ենք ընտրել նախնական պատվերի առաքման ժամը։'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setError(null)
      if (errors.name) nameInputRef.current?.focus()
      else if (errors.phone) phoneInputRef.current?.focus()
      return
    }

    setFieldErrors({})
    const { items: activeItems, displayItems, totalItemsCount } = buildLiveOrderItems(cart, stockOverrides)
    if (activeItems.length === 0) {
      setError('Պատվերի համար առկա ապրանքներ չկան')
      return
    }

    const trimmedNotes = notes.trim()
    const trimmedTimeframe = requiresPreorder ? deliveryTimeframe.trim() : ''
    const total = Math.max(0, cartSubtotal + effectiveQuote.deliveryFee)
    setPendingOrder({
      customerName: trimmedName,
      phone: trimmedPhone,
      address: finalAddress,
      deliveryDistrict: derivedDistrict,
      payment,
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
      ...(trimmedTimeframe ? { deliveryTimeframe: trimmedTimeframe } : {}),
      location: selection.location,
      items: activeItems,
      displayItems,
      totalItemsCount,
      subtotal: cartSubtotal,
      deliveryFee: effectiveQuote.deliveryFee,
      deliveryDistanceKm: effectiveQuote.distanceKm,
      deliveryFeePerKm: effectiveQuote.feePerKm,
      deliveryDistanceSource: effectiveQuote.source,
      isFreeDelivery: effectiveQuote.isFree,
      total,
    })
    setError(null)
    dispatchTurnstile({ type: 'ENTER_CONFIRM' })
    setStep('confirm')
  }

  const handleBackToForm = () => {
    dispatchTurnstile({ type: 'LEAVE_CONFIRM' })
    setStep('form')
    setError(null)
  }

  const handleTurnstileToken = (token: string | null) => {
    if (token) {
      dispatchTurnstile({ type: 'TOKEN_RECEIVED', token })
      setError((prev) =>
        prev === TURNSTILE_REQUIRED_ERROR || prev === TURNSTILE_EXPIRED_ERROR ? null : prev,
      )
    } else {
      dispatchTurnstile({ type: 'WIDGET_ERROR' })
    }
  }

  const handleTurnstileExpire = () => { dispatchTurnstile({ type: 'TOKEN_EXPIRED' }); setError(TURNSTILE_EXPIRED_ERROR) }
  const handleTurnstileError = () => { dispatchTurnstile({ type: 'WIDGET_ERROR' }) }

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
      const result = await submitCheckoutOrder({
        pendingOrder,
        website,
        turnstileToken: turnstileState.token,
        idempotencyKeyRef,
        placeOrder,
      })

      if (result.status === 'success') {
        dispatchTurnstile({ type: 'LEAVE_CONFIRM' })
        setPendingOrder(null)
        setSubmittedOrder(result.order)
        setStep('done')
        onOrderCompleted()
        return
      }
      if (result.status === 'noop') return

      setError(result.message)
      if (turnstileConfig.required) {
        dispatchTurnstile({ type: 'SUBMIT_FAILED' })
      }
      if (result.status === 'api_error') {
        if (result.cartEmpty || result.returnToForm) {
          setPendingOrder(null)
          dispatchTurnstile({ type: 'LEAVE_CONFIRM' })
          setStep('form')
        } else {
          setPendingOrder(result.refreshedOrder)
        }
      }
    } finally {
      submittingRef.current = false
      onSubmittingChange(false)
    }
  }

  const canContinue =
    Boolean(selection.location) &&
    Boolean(effectiveQuote) &&
    !selection.quoting &&
    !selection.quoteError &&
    (!requiresPreorder || deliveryTimeframe.trim().length > 0) &&
    name.trim().length >= 2 &&
    isValidArmenianPhone(phone) &&
    ((selection.location?.resolvedAddress || selection.address).trim().length >= 4 ||
      Boolean(selection.location))

  return {
    step, contact, storeStatus, cartSubtotal, name, phone, notes, deliveryTimeframe, payment, website,
    selection, effectiveQuote, isWaitingForQuote, error, fieldErrors, pendingOrder, submittedOrder,
    canContinue, turnstileConfig, turnstileResetKey: turnstileState.resetKey,
    nameInputRef, phoneInputRef,
    setNotes, setPayment, setWebsite,
    handleNameChange, handlePhoneChange, handleDeliveryTimeframeChange, handleContinueToConfirm, handleBackToForm,
    handleTurnstileToken, handleTurnstileExpire, handleTurnstileError, handleInstantPlaceOrder,
  }
}
