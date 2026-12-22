import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import { getSiteLogoUrl } from '~/lib/media'
import { AdminApiError, getSiteSettings } from '~/services/adminApi'
import {
  hasLiveSiteLogoOverride,
  setLiveSiteLogoUrl,
  useLiveSiteLogoUrl,
} from '~/store/siteLogoStore'

export const Route = createFileRoute('/admin/login')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect:
      typeof search.redirect === 'string' &&
      search.redirect.startsWith('/admin') &&
      !search.redirect.startsWith('//') &&
      !search.redirect.startsWith('/admin/login')
        ? search.redirect
        : undefined,
  }),
  head: () => ({
    meta: [{ title: 'Մուտք ադմին պանել | Plus-Minus' }],
  }),
  component: AdminLoginPage,
})

function AdminLoginPage() {
  const navigate = useNavigate()
  const { redirect } = Route.useSearch()
  const { user, loading, login, completeMfaLogin } = useAdminAuth()
  const { pushToast } = useToastActions()

  const [step, setStep] = useState<'credentials' | 'mfa'>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [mfaToken, setMfaToken] = useState('')
  const [useRecoveryMode, setUseRecoveryMode] = useState(false)
  const [mfaCode, setMfaCode] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')

  const [phase, setPhase] = useState<'idle' | 'submitting' | 'success'>('idle')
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

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-[#F4F7FA] px-4 py-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-[#1FD37F]/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -bottom-32 h-96 w-96 rounded-full bg-[#1DA8EE]/12 blur-3xl"
      />

      <div
        className={`relative w-full max-w-[430px] transition-all duration-300 ${
          phase === 'success' ? 'scale-[0.99] opacity-90' : 'opacity-100'
        }`}
      >
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-7 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] sm:p-9">
          {step === 'credentials' ? (
            <>
              <div className="flex flex-col items-center text-center">
                {showLoginLogo ? (
                  <img
                    src={resolvedLogoSrc!}
                    alt="Plus-Minus"
                    onError={() => {
                      if (resolvedLogoSrc) setFailedLogoSrc(resolvedLogoSrc)
                    }}
                    className="h-12 w-auto object-contain select-none"
                  />
                ) : (
                  <span className="select-none text-2xl font-extrabold tracking-[-0.03em] text-[#0E9F5A]">
                    Plus-Minus
                  </span>
                )}
                <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3 py-1 text-[11px] font-bold text-[#0E9F5A]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Միայն ադմինիստրատորի մուտք</span>
                </div>
                <h1 className="mt-3 text-xl font-extrabold text-[#1A2433]">
                  Մուտք ադմին պանել
                </h1>
                <p className="mt-1 text-xs text-[#6B7280]">
                  Մուտքագրեք ձեր ադմինիստրատորի էլ․ հասցեն և գաղտնաբառը
                </p>
              </div>

              <form method="post" onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Էլ․ հասցե
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                    <input
                      id="admin-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={phase !== 'idle'}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setEmail((v) => v.trim())}
                      placeholder="name@example.com"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2.5 pr-3.5 pl-10 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="mb-1.5 block text-xs font-semibold text-[#374151]"
                  >
                    Գաղտնաբառ
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                    <input
                      id="admin-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      disabled={phase !== 'idle'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2.5 pr-10 pl-10 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Թաքցնել գաղտնաբառը' : 'Ցույց տալ գաղտնաբառը'}
                      className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-[#9CA3AF] hover:text-[#374151]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <p role="alert" className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={phase !== 'idle'}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.55)] transition-all duration-200 ${
                    phase === 'success'
                      ? 'bg-[#0E9F5A]'
                      : 'bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] hover:brightness-105 disabled:cursor-wait disabled:opacity-85'
                  }`}
                >
                  {phase === 'submitting' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Մուտք է գործվում...</span>
                    </>
                  ) : phase === 'success' ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Մուտքը հաստատվեց...</span>
                    </>
                  ) : (
                    <span>Մուտք գործել</span>
                  )}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]">
                  {useRecoveryMode ? (
                    <KeyRound className="h-7 w-7" />
                  ) : (
                    <Smartphone className="h-7 w-7" />
                  )}
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3 py-1 text-[11px] font-bold text-[#0E9F5A]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Երկփուլային անվտանգություն (2FA)</span>
                </div>
                <h1 className="mt-3 text-xl font-extrabold text-[#1A2433]">
                  Հաստատեք Ձեր ինքնությունը
                </h1>
                <p className="mt-1 text-xs text-[#6B7280]">
                  {useRecoveryMode
                    ? 'Մուտքագրեք մեկանգամյա վերականգնման կոդերից մեկը'
                    : 'Բացեք Google Authenticator-ը և մուտքագրեք 6-նիշանոց կոդը'}
                </p>
              </div>

              <form method="post" onSubmit={handleMfaSubmit} className="mt-6 space-y-4">
                {!useRecoveryMode ? (
                  <div>
                    <label
                      htmlFor="admin-mfa-code"
                      className="mb-1.5 block text-xs font-semibold text-[#374151]"
                    >
                      Google Authenticator կոդ
                    </label>
                    <input
                      ref={mfaInputRef}
                      id="admin-mfa-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      disabled={phase !== 'idle'}
                      value={mfaCode}
                      onChange={(e) =>
                        setMfaCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                      }
                      placeholder="000000"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-center font-mono text-lg font-extrabold tracking-[0.45em] text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
                    />
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="admin-recovery-code"
                      className="mb-1.5 block text-xs font-semibold text-[#374151]"
                    >
                      Վերականգնման կոդ
                    </label>
                    <input
                      ref={mfaInputRef}
                      id="admin-recovery-code"
                      type="text"
                      autoComplete="off"
                      required
                      disabled={phase !== 'idle'}
                      value={recoveryCode}
                      onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                      placeholder="XXXX-XXXX-XXXX-XXXX"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-center font-mono text-sm font-bold tracking-widest text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
                    />
                  </div>
                )}

                {error && (
                  <p role="alert" className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={phase !== 'idle'}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.55)] transition-all duration-200 ${
                    phase === 'success'
                      ? 'bg-[#0E9F5A]'
                      : 'bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] hover:brightness-105 disabled:cursor-wait disabled:opacity-85'
                  }`}
                >
                  {phase === 'submitting' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Ստուգվում է...</span>
                    </>
                  ) : phase === 'success' ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Մուտքը հաստատվեց...</span>
                    </>
                  ) : (
                    <span>Հաստատել և մուտք գործել</span>
                  )}
                </button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    disabled={phase !== 'idle'}
                    onClick={() => {
                      setUseRecoveryMode((prev) => !prev)
                      setError(null)
                    }}
                    className="font-semibold text-[#0E9F5A] hover:underline"
                  >
                    {useRecoveryMode
                      ? 'Օգտագործել Authenticator կոդը'
                      : 'Օգտագործել վերականգնման կոդ'}
                  </button>
                  <button
                    type="button"
                    disabled={phase !== 'idle'}
                    onClick={handleBackToCredentials}
                    className="font-semibold text-[#6B7280] hover:text-[#1A2433]"
                  >
                    Վերադառնալ
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        <div className="mt-5 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] transition-colors hover:text-[#0E9F5A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Վերադառնալ խանութ</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
