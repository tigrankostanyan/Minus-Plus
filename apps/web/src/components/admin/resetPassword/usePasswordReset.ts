import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useToastActions } from '~/context/ToastContext'
import {
  AdminApiError,
  confirmPasswordReset,
  requestPasswordReset,
  validatePasswordResetToken,
  verifyPasswordResetCode,
} from '~/services/adminApi'
import { scrubResetTokenFromUrl } from './resetUrl'

export type ResetStep =
  | 'validating'
  | 'verify_code'
  | 'new_password'
  | 'success'
  | 'closed'

const CLOSED_CODES = new Set([
  'RESET_LINK_EXPIRED',
  'RESET_LINK_USED',
  'RESET_CODE_LOCKED',
  'RESET_LINK_INVALID',
])

const EXPIRED_CLOSED_MESSAGE =
  'Հղման 10 րոպե ժամկետը լրացել է։ Պահանջեք նոր հղում։'

export function formatRemaining(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function usePasswordReset(token?: string) {
  const { pushToast } = useToastActions()
  const [activeToken, setActiveToken] = useState<string>(() => (token || '').trim())
  const [step, setStep] = useState<ResetStep>('validating')
  const [maskedEmail, setMaskedEmail] = useState('')
  const [expiresAtMs, setExpiresAtMs] = useState<number | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const [closedReason, setClosedReason] = useState('')

  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [requestEmail, setRequestEmail] = useState('')
  const [requestBusy, setRequestBusy] = useState(false)
  const [requestNotice, setRequestNotice] = useState<string | null>(null)
  const [requestError, setRequestError] = useState<string | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const clean = (token || '').trim()
    if (clean) {
      setActiveToken((prev) => (prev === clean ? prev : clean))
      scrubResetTokenFromUrl()
    }
  }, [token])

  useEffect(() => {
    const cleanToken = activeToken.trim()
    if (!cleanToken) {
      setStep('closed')
      setClosedReason('Վերականգնման հղումը բացակայում է կամ անվավեր է։')
      return
    }

    let cancelled = false
    setStep('validating')
    setError(null)

    void validatePasswordResetToken(cleanToken)
      .then((res) => {
        if (cancelled) return
        const serverExpiresMs = new Date(res.expiresAt).getTime()
        const computedMs =
          Number.isFinite(serverExpiresMs) && serverExpiresMs > Date.now()
            ? serverExpiresMs
            : Date.now() + Math.max(0, res.remainingSeconds) * 1000
        setMaskedEmail(res.maskedEmail)
        setExpiresAtMs(computedMs)
        setRemainingSeconds(Math.max(0, Math.ceil((computedMs - Date.now()) / 1000)))
        setStep(res.verified ? 'new_password' : 'verify_code')
      })
      .catch((err) => {
        if (cancelled) return
        setStep('closed')
        setClosedReason(
          err instanceof Error
            ? err.message
            : 'Վերականգնման հղումն անվավեր է կամ ժամկետանց։',
        )
      })

    return () => {
      cancelled = true
    }
  }, [activeToken])

  useEffect(() => {
    if (
      (step !== 'verify_code' && step !== 'new_password') ||
      !expiresAtMs
    ) {
      return
    }

    const tick = () => {
      const next = Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000))
      setRemainingSeconds(next)
      if (next <= 0) {
        setStep('closed')
        setClosedReason(EXPIRED_CLOSED_MESSAGE)
        setError(null)
      }
    }

    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [step, expiresAtMs])

  const handleClosedError = (err: unknown): boolean => {
    if (err instanceof AdminApiError && err.code && CLOSED_CODES.has(err.code)) {
      setStep('closed')
      setClosedReason(err.message)
      setError(null)
      return true
    }
    return false
  }

  const handleVerifyCode = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !activeToken) return

    const cleanCode = code.replace(/\s+/g, '')
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Մուտքագրեք 6-նիշանոց վերականգնման կոդը։')
      return
    }

    setBusy(true)
    setError(null)
    try {
      await verifyPasswordResetCode({ token: activeToken, code: cleanCode })
      if (!mountedRef.current) return
      setStep('new_password')
      pushToast({
        title: 'Կոդը հաստատվեց',
        subtitle: 'Այժմ մուտքագրեք Ձեր նոր գաղտնաբառը',
        type: 'success',
      })
    } catch (err) {
      if (!mountedRef.current) return
      if (handleClosedError(err)) return
      setError(err instanceof Error ? err.message : 'Վերականգնման կոդը սխալ է։')
    } finally {
      if (mountedRef.current) setBusy(false)
    }
  }

  const handleConfirmPassword = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !activeToken) return

    if (password.length < 8) {
      setError('Գաղտնաբառը պետք է պարունակի առնվազն 8 նիշ։')
      return
    }
    if (password !== passwordConfirm) {
      setError('Գաղտնաբառերը չեն համընկնում։')
      return
    }

    setBusy(true)
    setError(null)
    try {
      await confirmPasswordReset({
        token: activeToken,
        password,
        passwordConfirm,
      })
      if (!mountedRef.current) return
      setPassword('')
      setPasswordConfirm('')
      setStep('success')
      pushToast({
        title: 'Գաղտնաբառը փոխվեց',
        subtitle: 'Այժմ կարող եք մուտք գործել նոր գաղտնաբառով',
        type: 'success',
      })
    } catch (err) {
      if (!mountedRef.current) return
      if (handleClosedError(err)) return
      setError(
        err instanceof Error
          ? err.message
          : 'Չհաջողվեց փոխել գաղտնաբառը։',
      )
    } finally {
      if (mountedRef.current) setBusy(false)
    }
  }

  const handleRequestNewLink = async (e: FormEvent) => {
    e.preventDefault()
    if (requestBusy) return
    const cleanEmail = requestEmail.trim().toLowerCase()
    if (!cleanEmail) {
      setRequestError('Մուտքագրեք էլ․ հասցեն։')
      return
    }
    setRequestBusy(true)
    setRequestError(null)
    setRequestNotice(null)
    try {
      const res = await requestPasswordReset(cleanEmail)
      if (!mountedRef.current) return
      setRequestNotice(
        res.message || 'Նոր վերականգնման հղումը և կոդը ուղարկվել են էլ․ փոստին։',
      )
    } catch (err) {
      if (!mountedRef.current) return
      setRequestError(
        err instanceof Error ? err.message : 'Չհաջողվեց ուղարկել նոր հղումը։',
      )
    } finally {
      if (mountedRef.current) setRequestBusy(false)
    }
  }

  return {
    step,
    maskedEmail,
    remainingSeconds,
    closedReason,
    code,
    setCode,
    password,
    setPassword,
    passwordConfirm,
    setPasswordConfirm,
    showPassword,
    toggleShowPassword: () => setShowPassword((prev) => !prev),
    showPasswordConfirm,
    toggleShowPasswordConfirm: () => setShowPasswordConfirm((prev) => !prev),
    busy,
    error,
    requestEmail,
    setRequestEmail,
    requestBusy,
    requestNotice,
    requestError,
    handleVerifyCode,
    handleConfirmPassword,
    handleRequestNewLink,
  }
}
