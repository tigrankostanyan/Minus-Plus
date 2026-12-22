import type { FormEvent, RefObject } from 'react'
import { CheckCircle2, KeyRound, Loader2, ShieldCheck, Smartphone } from 'lucide-react'
import type { LoginPhase } from './useAdminLogin'

interface LoginMfaFormProps {
  useRecoveryMode: boolean
  onToggleRecoveryMode: () => void
  mfaInputRef: RefObject<HTMLInputElement | null>
  mfaCode: string
  onMfaCodeChange: (value: string) => void
  recoveryCode: string
  onRecoveryCodeChange: (value: string) => void
  phase: LoginPhase
  error: string | null
  onSubmit: (e: FormEvent) => Promise<void>
  onBackToCredentials: () => void
}

export function LoginMfaForm({
  useRecoveryMode,
  onToggleRecoveryMode,
  mfaInputRef,
  mfaCode,
  onMfaCodeChange,
  recoveryCode,
  onRecoveryCodeChange,
  phase,
  error,
  onSubmit,
  onBackToCredentials,
}: LoginMfaFormProps) {
  return (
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

      <form method="post" onSubmit={onSubmit} className="mt-6 space-y-4">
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
                onMfaCodeChange(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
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
              onChange={(e) => onRecoveryCodeChange(e.target.value.toUpperCase())}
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
            onClick={onToggleRecoveryMode}
            className="font-semibold text-[#0E9F5A] hover:underline"
          >
            {useRecoveryMode
              ? 'Օգտագործել Authenticator կոդը'
              : 'Օգտագործել վերականգնման կոդ'}
          </button>
          <button
            type="button"
            disabled={phase !== 'idle'}
            onClick={onBackToCredentials}
            className="font-semibold text-[#6B7280] hover:text-[#1A2433]"
          >
            Վերադառնալ
          </button>
        </div>
      </form>
    </>
  )
}
