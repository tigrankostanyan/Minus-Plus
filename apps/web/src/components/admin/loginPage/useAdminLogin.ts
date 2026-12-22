import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import { getSiteLogoUrl } from '~/lib/media'
import { AdminApiError, getSiteSettings } from '~/services/adminApi'
import {
  hasLiveSiteLogoOverride,
  setLiveSiteLogoUrl,
  useLiveSiteLogoUrl,
} from '~/store/siteLogoStore'

export type LoginStep = 'credentials' | 'mfa'
export type LoginPhase = 'idle' | 'submitting' | 'success'

export function useAdminLogin(redirect?: string) {
  const navigate = useNavigate()
  const { user, loading, login, completeMfaLogin } = useAdminAuth()
  const { pushToast } = useToastActions()

  const [step, setStep] = useState<LoginStep>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [mfaToken, setMfaToken] = useState('')
  const [useRecoveryMode, setUseRecoveryMode] = useState(false)
  const [mfaCode, setMfaCode] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')

  const [phase, setPhase] = useState<LoginPhase>('idle')
  const [error, setError] = useState<string | null>(null)
  const liveLogoUrl = useLiveSiteLogoUrl()
  const [failedLogoSrc, setFailedLogoSrc] = useState<string | null>(null)
  const suppressRedirectRef = useRef(false)
  const mountedRef = useRef(true)
  const mfaInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (hasLiveSiteLogoOverride()) return
    let cancelled = false
    void getSiteSettings()
      .then((data) => {
        if (!cancelled) {
          setLiveSiteLogoUrl(getSiteLogoUrl(data))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const resolvedLogoSrc = liveLogoUrl || null
  const showLoginLogo = Boolean(resolvedLogoSrc && failedLogoSrc !== resolvedLogoSrc)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const navigateAfterLogin = () => {
    if (redirect) {
      void navigate({ href: redirect, replace: true })
      return
    }
    void navigate({ to: '/admin', replace: true })
  }

  useEffect(() => {
    if (!loading && user?.role === 'admin' && !suppressRedirectRef.current) {
      navigateAfterLogin()
    }
  }, [loading, user, navigate, redirect])

  useEffect(() => {
    if (step === 'mfa') {
      setTimeout(() => mfaInputRef.current?.focus(), 60)
    }
  }, [step, useRecoveryMode])

  const finishSuccessLogin = async () => {
    setPhase('success')
    pushToast({
      title: 'Բարի գալուստ',
      subtitle: 'Դուք հաջողությամբ մուտք գործեցիք ադմին պանել',
      type: 'success',
    })
    await new Promise((r) => setTimeout(r, 450))
    if (!mountedRef.current) return
    navigateAfterLogin()
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (phase !== 'idle') return

    const cleanEmail = email.trim().toLowerCase()
    setEmail(cleanEmail)

    if (!cleanEmail || !password) {
      const msg = 'Մուտքագրեք էլ․ հասցեն և գաղտնաբառը'
      setError(msg)
      pushToast({ title: 'Մուտքի սխալ', subtitle: msg, type: 'error' })
      return
    }

    suppressRedirectRef.current = true
    setError(null)
    setPhase('submitting')

    const startedAt = Date.now()
    try {
      const result = await login(cleanEmail, password)
      const elapsed = Date.now() - startedAt
      if (elapsed < 420) {
        await new Promise((r) => setTimeout(r, 420 - elapsed))
      }
      if (!mountedRef.current) return

      if (result.status === 'mfa_required') {
        suppressRedirectRef.current = false
        setMfaToken(result.mfaToken)
        setMfaCode('')
        setRecoveryCode('')
        setUseRecoveryMode(false)
        setPhase('idle')
        setStep('mfa')
        return
      }

      await finishSuccessLogin()
    } catch (err) {
      if (!mountedRef.current) return
      suppressRedirectRef.current = false
      setPhase('idle')
      const msg =
        err instanceof Error
          ? err.message
          : 'Սխալ էլ․ հասցե կամ գաղտնաբառ'
      setError(msg)
      pushToast({
        title: 'Մուտքի սխալ',
        subtitle: msg,
        type: 'error',
      })
    }
  }

  const handleMfaSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (phase !== 'idle') return

    const cleanCode = mfaCode.replace(/\s+/g, '')
    const cleanRecovery = recoveryCode.trim().toUpperCase()

    if (!useRecoveryMode && !/^\d{6}$/.test(cleanCode)) {
      const msg = 'Մուտքագրեք Google Authenticator-ի 6-նիշանոց կոդը'
      setError(msg)
      pushToast({ title: 'Հաստատման սխալ', subtitle: msg, type: 'error' })
      return
    }
    if (useRecoveryMode && !cleanRecovery) {
      const msg = 'Մուտքագրեք վերականգնման կոդը'
      setError(msg)
      pushToast({ title: 'Հաստատման սխալ', subtitle: msg, type: 'error' })
      return
    }

    suppressRedirectRef.current = true
    setError(null)
    setPhase('submitting')

    try {
      await completeMfaLogin({
        mfaToken,
        code: useRecoveryMode ? undefined : cleanCode,
        recoveryCode: useRecoveryMode ? cleanRecovery : undefined,
      })
      if (!mountedRef.current) return
      await finishSuccessLogin()
    } catch (err) {
      if (!mountedRef.current) return
      suppressRedirectRef.current = false
      setPhase('idle')
      const msg =
        err instanceof Error
          ? err.message
          : 'Երկփուլային հաստատման կոդը սխալ է'
      setError(msg)
      pushToast({
        title: 'Հաստատման սխալ',
        subtitle: msg,
        type: 'error',
      })
      if (err instanceof AdminApiError && err.code === 'MFA_CHALLENGE_INVALID') {
        setStep('credentials')
        setMfaToken('')
        setMfaCode('')
        setRecoveryCode('')
      }
    }
  }

  const handleBackToCredentials = () => {
    setStep('credentials')
    setMfaToken('')
    setMfaCode('')
    setRecoveryCode('')
    setUseRecoveryMode(false)
    setError(null)
    setPhase('idle')
  }

  const toggleRecoveryMode = () => {
    setUseRecoveryMode((prev) => !prev)
    setError(null)
  }

  return {
    step,
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    useRecoveryMode,
    toggleRecoveryMode,
    mfaCode,
    setMfaCode,
    recoveryCode,
    setRecoveryCode,
    phase,
    error,
    resolvedLogoSrc,
    showLoginLogo,
    onLogoError: () => {
      if (resolvedLogoSrc) setFailedLogoSrc(resolvedLogoSrc)
    },
    mfaInputRef,
    handleSubmit,
    handleMfaSubmit,
    handleBackToCredentials,
  }
}
