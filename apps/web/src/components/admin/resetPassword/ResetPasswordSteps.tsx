import type { FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { formatRemaining } from './usePasswordReset'

function CountdownBadge({ remainingSeconds }: { remainingSeconds: number }) {
  const urgent = remainingSeconds <= 120
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold ${
        urgent
          ? 'border-rose-200 bg-rose-50 text-rose-600'
          : 'border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]'
      }`}
    >
      <Clock className="h-3 w-3" />
      <span>{formatRemaining(remainingSeconds)}</span>
    </span>
  )
}

interface ResetVerifyCodeStepProps {
  maskedEmail: string
  remainingSeconds: number
  code: string
  onCodeChange: (value: string) => void
  busy: boolean
  error: string | null
  onSubmit: (e: FormEvent) => Promise<void>
}

export function ResetVerifyCodeStep({
  maskedEmail,
  remainingSeconds,
  code,
  onCodeChange,
  busy,
  error,
  onSubmit,
}: ResetVerifyCodeStepProps) {
  return (
    <>
      <div className="flex flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-0.5 text-[11px] font-semibold text-[#374151]">
            <Mail className="h-3 w-3 text-[#6B7280]" />
            <span>{maskedEmail}</span>
          </span>
          <CountdownBadge remainingSeconds={remainingSeconds} />
        </div>
        <h1 className="mt-3 text-xl font-extrabold text-[#1A2433]">
          Հաստատեք վերականգնման կոդը
        </h1>
        <p className="mt-1 text-xs text-[#6B7280]">
          Մուտքագրեք Ձեր էլ․ փոստին ուղարկված 6-նիշանոց կոդը
        </p>
      </div>

      <form method="post" onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="reset-otp-code"
            className="mb-1.5 block text-xs font-semibold text-[#374151]"
          >
            Վերականգնման կոդ (6 նիշ)
          </label>
          <input
            id="reset-otp-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            disabled={busy}
            value={code}
            onChange={(e) => onCodeChange(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
            placeholder="000000"
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-center font-mono text-lg font-extrabold tracking-[0.45em] text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] py-3 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.55)] transition-all duration-200 hover:brightness-105 disabled:cursor-wait disabled:opacity-80"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Ստուգվում է…</span>
            </>
          ) : (
            <span>Հաստատել կոդը</span>
          )}
        </button>
      </form>
    </>
  )
}

interface ResetNewPasswordStepProps {
  remainingSeconds: number
  password: string
  onPasswordChange: (value: string) => void
  passwordConfirm: string
  onPasswordConfirmChange: (value: string) => void
  showPassword: boolean
  onToggleShowPassword: () => void
  showPasswordConfirm: boolean
  onToggleShowPasswordConfirm: () => void
  busy: boolean
  error: string | null
  onSubmit: (e: FormEvent) => Promise<void>
}

export function ResetNewPasswordStep({
  remainingSeconds,
  password,
  onPasswordChange,
  passwordConfirm,
  onPasswordConfirmChange,
  showPassword,
  onToggleShowPassword,
  showPasswordConfirm,
  onToggleShowPasswordConfirm,
  busy,
  error,
  onSubmit,
}: ResetNewPasswordStepProps) {
  return (
    <>
      <div className="flex flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]">
          <Lock className="h-7 w-7" />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-2.5 py-0.5 text-[11px] font-bold text-[#0E9F5A]">
            <CheckCircle2 className="h-3 w-3" />
            <span>Էլ․ հասցեն հաստատված է</span>
          </span>
          <CountdownBadge remainingSeconds={remainingSeconds} />
        </div>
        <h1 className="mt-3 text-xl font-extrabold text-[#1A2433]">
          Ստեղծեք նոր գաղտնաբառ
        </h1>
        <p className="mt-1 text-xs text-[#6B7280]">
          Մուտքագրեք և հաստատեք Ձեր նոր գաղտնաբառը (առնվազն 8 նիշ)
        </p>
      </div>

      <form method="post" onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="reset-new-password"
            className="mb-1.5 block text-xs font-semibold text-[#374151]"
          >
            Նոր գաղտնաբառ
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              id="reset-new-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              disabled={busy}
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder="Առնվազն 8 նիշ"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2.5 pr-10 pl-10 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
            />
            <button
              type="button"
              onClick={onToggleShowPassword}
              aria-label={showPassword ? 'Թաքցնել գաղտնաբառը' : 'Ցույց տալ գաղտնաբառը'}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-[#9CA3AF] hover:text-[#374151]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="reset-confirm-password"
            className="mb-1.5 block text-xs font-semibold text-[#374151]"
          >
            Հաստատել նոր գաղտնաբառը
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              id="reset-confirm-password"
              type={showPasswordConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              disabled={busy}
              value={passwordConfirm}
              onChange={(e) => onPasswordConfirmChange(e.target.value)}
              placeholder="Կրկնեք նոր գաղտնաբառը"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2.5 pr-10 pl-10 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
            />
            <button
              type="button"
              onClick={onToggleShowPasswordConfirm}
              aria-label={showPasswordConfirm ? 'Թաքցնել գաղտնաբառը' : 'Ցույց տալ գաղտնաբառը'}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-[#9CA3AF] hover:text-[#374151]"
            >
              {showPasswordConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] py-3 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.55)] transition-all duration-200 hover:brightness-105 disabled:cursor-wait disabled:opacity-80"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Պահպանվում է…</span>
            </>
          ) : (
            <span>Փոխել գաղտնաբառը</span>
          )}
        </button>
      </form>
    </>
  )
}

export function ResetSuccessView() {
  return (
    <div className="flex flex-col items-center text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]">
        <CheckCircle2 className="h-8 w-8" />
      </div>
      <h1 className="mt-4 text-xl font-extrabold text-[#1A2433]">
        Գաղտնաբառը հաջողությամբ փոխվեց
      </h1>
      <p className="mt-1.5 text-xs text-[#6B7280]">
        Այժմ կարող եք մուտք գործել նոր գաղտնաբառով։
      </p>
      <Link
        to="/admin/login"
        className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] py-3 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.55)] transition-all duration-200 hover:brightness-105"
      >
        Մուտք գործել ադմին պանել
      </Link>
    </div>
  )
}
