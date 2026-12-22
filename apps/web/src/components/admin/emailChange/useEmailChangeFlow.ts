import { useEffect, useState, type FormEvent } from 'react'
import { useToastActions } from '~/context/ToastContext'
import {
  confirmEmailChange,
  requestEmailChange,
  verifyEmailChangeCode,
} from '~/services/adminApi'

export type EmailChangeStep = 'request' | 'verify' | 'confirm'

interface UseEmailChangeFlowOptions {
  currentEmail: string
  mfaEnabled: boolean
  onEmailChanged: () => Promise<void>
}

export function useEmailChangeFlow({
  currentEmail,
  mfaEnabled,
  onEmailChanged,
}: UseEmailChangeFlowOptions) {
  const { showToast } = useToastActions()

  const [step, setStep] = useState<EmailChangeStep>('request')
  const [passwordCurrent, setPasswordCurrent] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [verificationToken, setVerificationToken] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newEmailConfirm, setNewEmailConfirm] = useState('')

  const [maskedEmail, setMaskedEmail] = useState('')
  const [deliveryChannel, setDeliveryChannel] = useState<'email' | 'console'>('email')
  const [cooldown, setCooldown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const resetFlow = () => {
    setStep('request')
    setPasswordCurrent('')
    setTotpCode('')
    setOtpCode('')
    setVerificationToken('')
    setNewEmail('')
    setNewEmailConfirm('')
    setError(null)
  }

  const handleRequestCode = async (e?: FormEvent) => {
    e?.preventDefault()
    if (busy) return
    setError(null)

    if (!passwordCurrent) {
      setError('Մուտքագրեք ընթացիկ գաղտնաբառը')
      return
    }
    const cleanTotp = totpCode.replace(/\s+/g, '')
    if (mfaEnabled && !/^\d{6}$/.test(cleanTotp)) {
      setError('Մուտքագրեք Google Authenticator-ի 6-նիշանոց կոդը')
      return
    }

    setBusy(true)
    try {
      const res = await requestEmailChange({
        passwordCurrent,
        totpCode: mfaEnabled ? cleanTotp : undefined,
      })
      setMaskedEmail(res.maskedEmail || currentEmail)
      setDeliveryChannel(res.deliveryChannel ?? 'email')
      setCooldown(res.cooldownSeconds || 60)
      setOtpCode('')
      setStep('verify')
      showToast('Հաստատման կոդն ուղարկվել է Ձեր հին էլ․ հասցեին')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Չհաջողվեց ուղարկել հաստատման կոդը',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleVerifyCode = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    const cleanOtp = otpCode.replace(/\s+/g, '')
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Մուտքագրեք 6-նիշանոց հաստատման կոդը')
      return
    }
    setBusy(true)
    try {
      const res = await verifyEmailChangeCode(cleanOtp)
      setVerificationToken(res.verificationToken)
      setStep('confirm')
      showToast('Կոդը հաստատվեց։ Մուտքագրեք նոր էլ․ հասցեն')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Կոդը սխալ է կամ ժամկետանց')
    } finally {
      setBusy(false)
    }
  }

  const handleConfirmEmail = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    const cleanEmail = newEmail.trim().toLowerCase()
    const cleanConfirm = newEmailConfirm.trim().toLowerCase()

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Մուտքագրեք վավեր էլ․ հասցե')
      return
    }
    if (cleanEmail === currentEmail.trim().toLowerCase()) {
      setError('Նոր էլ․ հասցեն չի կարող համընկնել ընթացիկի հետ')
      return
    }
    if (cleanEmail !== cleanConfirm) {
      setError('Նոր էլ․ հասցեները չեն համընկնում')
      return
    }

    setBusy(true)
    try {
      await confirmEmailChange({
        verificationToken,
        newEmail: cleanEmail,
      })
      resetFlow()
      await onEmailChanged()
      showToast('Էլ․ հասցեն հաջողությամբ փոխվեց')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց փոխել էլ․ հասցեն')
    } finally {
      setBusy(false)
    }
  }

  const handleResendCode = () => {
    // MFA-protected accounts must enter a fresh TOTP code before re-requesting.
    if (mfaEnabled) {
      setStep('request')
      setTotpCode('')
      setError(null)
    } else {
      void handleRequestCode()
    }
  }

  return {
    step,
    passwordCurrent,
    setPasswordCurrent,
    totpCode,
    setTotpCode,
    otpCode,
    setOtpCode,
    newEmail,
    setNewEmail,
    newEmailConfirm,
    setNewEmailConfirm,
    maskedEmail,
    deliveryChannel,
    cooldown,
    busy,
    error,
    resetFlow,
    handleRequestCode,
    handleVerifyCode,
    handleConfirmEmail,
    handleResendCode,
  }
}
