import { useEffect, useReducer, useRef, useState, type FormEvent } from 'react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import {
  useCartItems,
  useCartTotals,
  useDeliveryDistrict,
  useShopActions,
  useShopSelector,
} from '~/hooks/useShopStore'
import type { CheckoutPaymentMethod, OrderRecord } from '~/types/shop'
import type { PersistedIdempotencyEntry } from '~/utils/idempotency'
import { isValidArmenianPhone } from '~/utils/phone'
import {
  INITIAL_TURNSTILE_STATE,
  resolveTurnstileCheckoutConfig,
  turnstileReducer,
} from '~/utils/turnstile'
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
import { useCheckoutLocation } from './useCheckoutLocation'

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
  const { cartSubtotal, deliveryFee, cartTotal } = useCartTotals()
  const deliveryDistrict = useDeliveryDistrict()
  const { contact, turnstileEnabled, turnstileSiteKey } = useStoreConfig()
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
  const [payment, setPayment] = useState<CheckoutPaymentMethod>('cash')
  const [website, setWebsite] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pendingOrder, setPendingOrder] = useState<PendingOrderPayload | null>(null)
  const [submittedOrder, setSubmittedOrder] = useState<OrderRecord | null>(null)

  const clearFieldError = (field: CheckoutField) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const { [field]: _removed, ...rest } = prev
      return rest
    })
  }

  const locationState = useCheckoutLocation({
    onResolvedAddress: (resolvedAddress) => {
      setAddress(resolvedAddress)
      clearFieldError('address')
    },
    onClearGlobalError: () => setError(null),
  })
  const [address, setAddress] = useState(locationState.initialAddress)

  const nameInputRef = useRef<HTMLInputElement>(null)
  const phoneInputRef = useRef<HTMLInputElement>(null)
  const addressInputRef = useRef<HTMLInputElement>(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    if (!open) {
      dispatchTurnstile({ type: 'LEAVE_CONFIRM' })
    }
  }, [open])

  const handleNameChange = (value: string) => {
    setName(value)
    clearFieldError('name')
  }

  const handlePhoneChange = (value: string) => {
    setPhone(value)
    clearFieldError('phone')
  }

  const handleAddressChange = (value: string) => {
    setAddress(value)
    clearFieldError('address')
  }

  const handleContinueToConfirm = (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return

    const fallbackDistrict = deliveryDistrict || contact?.defaultDeliveryDistrict || 'Ք․ Արթիկ'
    const { trimmedName, trimmedPhone, finalAddress, errors } = validateCheckoutFields({
      name,
      phone,
      address,
      location: locationState.location,
      fallbackDistrict,
    })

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
      deliveryDistrict: fallbackDistrict,
      payment,
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
      ...(locationState.location ? { location: locationState.location } : {}),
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

  const handleTurnstileExpire = () => {
    dispatchTurnstile({ type: 'TOKEN_EXPIRED' })
    setError(TURNSTILE_EXPIRED_ERROR)
  }

  const handleTurnstileError = () => {
    dispatchTurnstile({ type: 'WIDGET_ERROR' })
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
        if (result.cartEmpty) {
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
    name.trim().length >= 2 &&
    isValidArmenianPhone(phone) &&
    (address.trim().length >= 4 || Boolean(locationState.location))

  return {
    step,
    cartTotal,
    name,
    phone,
    address,
    notes,
    payment,
    website,
    location: locationState.location,
    locating: locationState.locating,
    locationError: locationState.locationError,
    error,
    fieldErrors,
    pendingOrder,
    submittedOrder,
    canContinue,
    turnstileConfig,
    turnstileResetKey: turnstileState.resetKey,
    nameInputRef,
    phoneInputRef,
    addressInputRef,
    setNotes,
    setPayment,
    setWebsite,
    handleNameChange,
    handlePhoneChange,
    handleAddressChange,
    handleDetectLocation: locationState.handleDetectLocation,
    handlePickLocation: locationState.handlePickLocation,
    handleClearLocation: locationState.handleClearLocation,
    handleContinueToConfirm,
    handleBackToForm,
    handleTurnstileToken,
    handleTurnstileExpire,
    handleTurnstileError,
    handleInstantPlaceOrder,
  }
}
