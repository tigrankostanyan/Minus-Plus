import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Loader2, Mail, ShieldCheck } from 'lucide-react'
import { useToastActions } from '~/context/ToastContext'
import {
  confirmEmailChange,
  requestEmailChange,
  verifyEmailChangeCode,
} from '~/services/adminApi'

interface AdminEmailChangeCardProps {
  currentEmail: string
  mfaEnabled: boolean
  onEmailChanged: () => Promise<void>
}

type Step = 'request' | 'verify' | 'confirm'

export function AdminEmailChangeCard({
  currentEmail,
  mfaEnabled,
  onEmailChanged,
}: AdminEmailChangeCardProps) {
  const { showToast } = useToastActions()

  const [step, setStep] = useState<Step>('request')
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
        err instanceof Error
          ? err.message
          : 'Չհաջողվեց ուղարկել հաստատման կոդը',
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

  const steps: Array<{ id: Step; label: string }> = [
    { id: 'request', label: '1. Հին էլ․ հասցե' },
    { id: 'verify', label: '2. Կոդի հաստատում' },
    { id: 'confirm', label: '3. Նոր էլ․ հասցե' },
  ]
  const currentIdx = steps.findIndex((s) => s.id === step)

  return (
    <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[#0E9F5A] shadow-xs">
          <Mail className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#1A2433]">
            Փոխել ադմինի էլ․ հասցեն
          </h3>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Նախ կուղարկվի 6-նիշանոց կոդ հին էլ․ հասցեին՝ հաստատելու համար, որ փոփոխությունը Դուք եք կատարում։
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {steps.map((item, idx) => {
          const active = item.id === step
          const completed = idx < currentIdx
          return (
            <div
              key={item.id}
              className={`rounded-lg border px-2.5 py-2 text-center text-[11px] font-bold transition-colors ${
                active
                  ? 'border-[#10B468] bg-[#F3FDF8] text-[#0E9F5A]'
                  : completed
                    ? 'border-[#A8EDCC] bg-white text-[#0E9F5A]'
                    : 'border-[#E5E7EB] bg-white text-[#9CA3AF]'
              }`}
            >
              {item.label}
            </div>
          )
        })}
      </div>

      {step === 'request' && (
        <form onSubmit={handleRequestCode} className="space-y-3.5">
          <div className="rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2.5">
            <span className="block text-[11px] font-semibold text-[#6B7280]">
              Ընթացիկ (հին) էլ․ հասցե
            </span>
            <span className="text-xs font-bold text-[#1A2433]">{currentEmail}</span>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Ընթացիկ գաղտնաբառ
            </label>
            <input
              type="password"
              required
              value={passwordCurrent}
              onChange={(e) => setPasswordCurrent(e.target.value)}
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
            />
          </div>

          {mfaEnabled && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Google Authenticator-ի 6-նիշանոց կոդ
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) =>
                  setTotpCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                }
                placeholder="000000"
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-sm font-bold tracking-[0.35em] outline-none focus:border-[#10B468]"
              />
            </div>
          )}

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-[#10B468] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Ուղարկել կոդը հին էլ․ հասցեին</span>
          </button>
        </form>
      )}

      {step === 'verify' && (
        <form onSubmit={handleVerifyCode} className="space-y-3.5">
          <div className="rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] p-3.5 text-xs text-[#1A2433]">
            <p className="font-semibold text-[#0E9F5A]">
              6-նիշանոց կոդն ուղարկվել է {maskedEmail || currentEmail} հասցեին
            </p>
            <p className="mt-1 text-[11px] text-[#4B5563]">
              Կոդը վավեր է 10 րոպե։ Ստուգեք նաև Spam բաժինը։
            </p>
            {deliveryChannel === 'console' && (
              <p className="mt-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">
                Տեղական (dev) ռեժիմ․ SMTP կարգավորված չէ, կոդը տպվել է սերվերի տերմինալում։
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Հաստատման կոդ (6 նիշ)
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={otpCode}
              onChange={(e) =>
                setOtpCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
              }
              placeholder="000000"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2.5 text-center font-mono text-base font-bold tracking-[0.4em] outline-none focus:border-[#10B468]"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg bg-[#10B468] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Հաստատել կոդը</span>
            </button>
            <button
              type="button"
              disabled={busy || cooldown > 0}
              onClick={() => {
                if (mfaEnabled) {
                  setStep('request')
                  setTotpCode('')
                  setError(null)
                } else {
                  void handleRequestCode()
                }
              }}
              className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-50"
            >
              {cooldown > 0 ? `Կրկին ուղարկել (${cooldown}վ)` : 'Կրկին ուղարկել'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={resetFlow}
              className="ml-auto rounded-lg px-3 py-2 text-xs font-semibold text-[#6B7280] hover:text-[#1A2433]"
            >
              Չեղարկել
            </button>
          </div>
        </form>
      )}

      {step === 'confirm' && (
        <form onSubmit={handleConfirmEmail} className="space-y-3.5">
          <div className="flex items-center gap-2 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3.5 py-2.5 text-xs font-semibold text-[#0E9F5A]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Հին էլ․ հասցեն հաստատված է։ Այժմ մուտքագրեք նոր էլ․ հասցեն։</span>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Նոր էլ․ հասցե
            </label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="new-admin@plusminus.am"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Կրկնել նոր էլ․ հասցեն
            </label>
            <input
              type="email"
              required
              value={newEmailConfirm}
              onChange={(e) => setNewEmailConfirm(e.target.value)}
              placeholder="new-admin@plusminus.am"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg bg-[#10B468] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              <span>Պահպանել նոր էլ․ հասցեն</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={resetFlow}
              className="ml-auto rounded-lg px-3 py-2 text-xs font-semibold text-[#6B7280] hover:text-[#1A2433]"
            >
              Չեղարկել
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
