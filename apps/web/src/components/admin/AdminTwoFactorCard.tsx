import { useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  KeyRound,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from 'lucide-react'
import { useToastActions } from '~/context/ToastContext'
import {
  disableMfa,
  enrollMfa,
  regenerateMfaRecoveryCodes,
  verifyMfaEnrollment,
  type MfaEnrollResponse,
  type MfaStatusResponse,
} from '~/services/adminApi'

interface AdminTwoFactorCardProps {
  mfaStatus: MfaStatusResponse | null
  loadingStatus: boolean
  onStatusChange: () => Promise<void>
}

export function AdminTwoFactorCard({
  mfaStatus,
  loadingStatus,
  onStatusChange,
}: AdminTwoFactorCardProps) {
  const { showToast } = useToastActions()

  const [enrollData, setEnrollData] = useState<MfaEnrollResponse | null>(null)
  const [verifyCode, setVerifyCode] = useState('')
  const [copiedSecret, setCopiedSecret] = useState(false)

  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [copiedCodes, setCopiedCodes] = useState(false)

  const [actionMode, setActionMode] = useState<'none' | 'regenerate' | 'disable'>('none')
  const [actionPassword, setActionPassword] = useState('')
  const [actionCode, setActionCode] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isEnabled = Boolean(mfaStatus?.enabled)

  const handleStartEnroll = async () => {
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      const data = await enrollMfa()
      setEnrollData(data)
      setVerifyCode('')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Չհաջողվեց սկսել 2FA կարգավորումը',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleVerifyEnroll = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const cleanCode = verifyCode.replace(/\s+/g, '')
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Մուտքագրեք Google Authenticator-ի 6-նիշանոց կոդը')
      return
    }
    setError(null)
    setBusy(true)
    try {
      const res = await verifyMfaEnrollment(cleanCode)
      setEnrollData(null)
      setVerifyCode('')
      setRecoveryCodes(res.recoveryCodes)
      await onStatusChange()
      showToast('Google Authenticator երկփուլային պաշտպանությունը միացվեց')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Հաստատման կոդը սխալ է կամ ժամկետանց',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleCopySecret = async () => {
    if (!enrollData?.secret) return
    await navigator.clipboard.writeText(enrollData.secret)
    setCopiedSecret(true)
    setTimeout(() => setCopiedSecret(false), 2000)
  }

  const handleCopyRecoveryCodes = async () => {
    if (!recoveryCodes?.length) return
    await navigator.clipboard.writeText(recoveryCodes.join('\n'))
    setCopiedCodes(true)
    showToast('Վերականգնման կոդերը պատճենվեցին')
    setTimeout(() => setCopiedCodes(false), 2000)
  }

  const handleDownloadRecoveryCodes = () => {
    if (!recoveryCodes?.length) return
    const content = [
      'Plus-Minus Admin Panel — 2FA Վերականգնման Կոդեր',
      `Ստեղծվել է՝ ${new Date().toLocaleString('hy-AM')}`,
      'Յուրաքանչյուր կոդ օգտագործվում է միայն մեկ անգամ։ Պահեք ապահով վայրում։',
      '',
      ...recoveryCodes,
    ].join('\n')
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'plusminus-2fa-recovery-codes.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleProtectedAction = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || actionMode === 'none') return
    const cleanCode = actionCode.replace(/\s+/g, '')
    if (!actionPassword) {
      setError('Մուտքագրեք ընթացիկ գաղտնաբառը')
      return
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Մուտքագրեք Google Authenticator-ի 6-նիշանոց կոդը')
      return
    }
    setError(null)
    setBusy(true)
    try {
      if (actionMode === 'disable') {
        await disableMfa({ password: actionPassword, code: cleanCode })
        setRecoveryCodes(null)
        showToast('Երկփուլային անվտանգությունն անջատվեց')
      } else {
        const res = await regenerateMfaRecoveryCodes({
          password: actionPassword,
          code: cleanCode,
        })
        setRecoveryCodes(res.recoveryCodes)
        showToast('Նոր վերականգնման կոդերը ստեղծվեցին')
      }
      setActionMode('none')
      setActionPassword('')
      setActionCode('')
      await onStatusChange()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Գործողությունը ձախողվեց')
    } finally {
      setBusy(false)
    }
  }

  const formatSecretGroups = (secret: string) =>
    secret.match(/.{1,4}/g)?.join(' ') || secret

  return (
    <div className="space-y-4 rounded-2xl border border-[#EFEFF2] bg-[#FAFAFB] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs ${
              isEnabled
                ? 'bg-[#E6F8EF] text-[#059E56]'
                : 'bg-amber-50 text-amber-600'
            }`}
          >
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#1F2937]">
              Երկփուլային անվտանգություն (Google Authenticator)
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Մուտքի և զգայուն գործողությունների ժամանակ պահանջվում է 6-նիշանոց կոդ Ձեր հեռախոսից։
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
            loadingStatus
              ? 'bg-slate-100 text-slate-600'
              : isEnabled
                ? 'border border-[#BCE3C9] bg-[#F3FBF7] text-[#059E56]'
                : 'border border-amber-200 bg-amber-50 text-amber-700'
          }`}
        >
          {loadingStatus ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : isEnabled ? (
            <ShieldCheck className="h-3.5 w-3.5" />
          ) : (
            <ShieldOff className="h-3.5 w-3.5" />
          )}
          <span>
            {loadingStatus
              ? 'Ստուգվում է...'
              : isEnabled
                ? 'Միացված է'
                : 'Անջատված է'}
          </span>
        </span>
      </div>

      {recoveryCodes && (
        <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="text-xs font-bold text-amber-900">
                Պահպանեք վերականգնման կոդերը (ցուցադրվում են միայն մեկ անգամ)
              </p>
              <p className="mt-0.5 text-[11px] text-amber-800">
                Եթե կորցնեք հասանելիությունը Google Authenticator-ին, այս մեկանգամյա կոդերով կարող եք մուտք գործել։
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {recoveryCodes.map((code) => (
              <div
                key={code}
                className="rounded-lg border border-amber-200/80 bg-white px-2.5 py-1.5 text-center font-mono text-xs font-bold tracking-wider text-[#1F2937]"
              >
                {code}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleCopyRecoveryCodes()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60"
            >
              {copiedCodes ? (
                <Check className="h-3.5 w-3.5 text-[#059E56]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>Պատճենել կոդերը</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadRecoveryCodes}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ներբեռնել (.txt)</span>
            </button>
            <button
              type="button"
              onClick={() => setRecoveryCodes(null)}
              className="ml-auto rounded-xl bg-amber-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-950"
            >
              Պահպանել եմ, փակել
            </button>
          </div>
        </div>
      )}

      {!isEnabled && !enrollData && (
        <div className="rounded-xl border border-[#EFEFF2] bg-white p-4">
          <p className="text-xs leading-relaxed text-[#4B5563]">
            Ադմին պանելի առավելագույն պաշտպանության համար միացրեք{' '}
            <span className="font-semibold text-[#1F2937]">Google Authenticator</span>-ը։
            Նույնիսկ գաղտնաբառի արտահոսքի դեպքում առանց Ձեր հեռախոսի հնարավոր չի լինի մուտք գործել։
          </p>
          <button
            type="button"
            disabled={busy || loadingStatus}
            onClick={() => void handleStartEnroll()}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#3BB77E] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#249360] disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <QrCode className="h-4 w-4" />
            )}
            <span>Միացնել Google Authenticator-ը</span>
          </button>
        </div>
      )}

      {!isEnabled && enrollData && (
        <form
          onSubmit={handleVerifyEnroll}
          className="space-y-4 rounded-xl border border-[#BCE3C9] bg-white p-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
            <div className="mx-auto flex flex-col items-center rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-xs">
              <img
                src={enrollData.qrCodeDataUrl}
                alt="Google Authenticator QR"
                className="h-44 w-44 rounded-lg"
              />
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold text-[#1F2937]">
                  Քայլ 1. Սկանավորեք QR կոդը
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                  Բացեք Google Authenticator հավելվածը, սեղմեք «+» և սկանավորեք QR կոդը։
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#6B7280]">
                    Կամ մուտքագրեք բանալին ձեռքով
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopySecret()}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#249360] hover:underline"
                  >
                    {copiedSecret ? (
                      <>
                        <Check className="h-3 w-3" />
                        <span>Պատճենված է</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Պատճենել</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1 font-mono text-xs font-bold tracking-wider break-all text-[#1F2937]">
                  {formatSecretGroups(enrollData.secret)}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#1F2937]">
                  Քայլ 2. Մուտքագրեք 6-նիշանոց կոդը
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={verifyCode}
                  onChange={(e) =>
                    setVerifyCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                  }
                  placeholder="000000"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-center font-mono text-base font-bold tracking-[0.4em] outline-none focus:border-[#3BB77E]"
                />
              </div>
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F1F5F9] pt-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEnrollData(null)
                setVerifyCode('')
                setError(null)
              }}
              className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#4B5563] hover:bg-[#F9FAFB]"
            >
              Չեղարկել
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3BB77E] px-5 py-2 text-xs font-bold text-white hover:bg-[#249360] disabled:opacity-60"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Հաստատել և միացնել</span>
            </button>
          </div>
        </form>
      )}

      {isEnabled && (
        <div className="space-y-3 rounded-xl border border-[#BCE3C9] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-[#1F2937]">
                Google Authenticator-ը ակտիվ է
              </p>
              <p className="text-[#6B7280]">
                Միացված է՝{' '}
                {mfaStatus?.enrolledAt
                  ? new Date(mfaStatus.enrolledAt).toLocaleString('hy-AM')
                  : '—'}
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3FBF7] px-3 py-1.5 text-xs font-semibold text-[#249360]">
              <KeyRound className="h-3.5 w-3.5" />
              <span>Մնացած վերականգնման կոդեր՝ {mfaStatus?.recoveryCodesRemaining ?? 0}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-3">
            <button
              type="button"
              onClick={() => {
                setError(null)
                setActionPassword('')
                setActionCode('')
                setActionMode((prev) =>
                  prev === 'regenerate' ? 'none' : 'regenerate',
                )
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Թարմացնել վերականգնման կոդերը</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null)
                setActionPassword('')
                setActionCode('')
                setActionMode((prev) =>
                  prev === 'disable' ? 'none' : 'disable',
                )
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <ShieldOff className="h-3.5 w-3.5" />
              <span>Անջատել 2FA-ն</span>
            </button>
          </div>

          {actionMode !== 'none' && (
            <form
              onSubmit={handleProtectedAction}
              className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-3.5"
            >
              <p className="text-xs font-bold text-[#1F2937]">
                {actionMode === 'disable'
                  ? 'Անջատել երկփուլային անվտանգությունը'
                  : 'Ստեղծել նոր վերականգնման կոդեր (հին կոդերը կդառնան անվավեր)'}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#374151]">
                    Ընթացիկ գաղտնաբառ
                  </label>
                  <input
                    type="password"
                    required
                    value={actionPassword}
                    onChange={(e) => setActionPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#3BB77E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#374151]">
                    Google Authenticator-ի 6-նիշանոց կոդ
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={actionCode}
                    onChange={(e) =>
                      setActionCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                    }
                    placeholder="000000"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-xs font-bold tracking-[0.3em] outline-none focus:border-[#3BB77E]"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setActionMode('none')
                    setError(null)
                  }}
                  className="rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#4B5563]"
                >
                  Չեղարկել
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold text-white disabled:opacity-60 ${
                    actionMode === 'disable'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-[#3BB77E] hover:bg-[#249360]'
                  }`}
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {actionMode === 'disable' ? 'Հաստատել անջատումը' : 'Ստեղծել նոր կոդեր'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {!enrollData && error && actionMode === 'none' && (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
          {error}
        </p>
      )}
    </div>
  )
}
