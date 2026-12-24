import type { FormEvent } from 'react'
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'

interface RequestCodeStepProps {
  currentEmail: string
  mfaEnabled: boolean
  passwordCurrent: string
  totpCode: string
  busy: boolean
  error: string | null
  onPasswordChange: (value: string) => void
  onTotpChange: (value: string) => void
  onSubmit: (e: FormEvent) => void
}

export function RequestCodeStep({
  currentEmail,
  mfaEnabled,
  passwordCurrent,
  totpCode,
  busy,
  error,
  onPasswordChange,
  onTotpChange,
  onSubmit,
}: RequestCodeStepProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-3.5">
      <div className="rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2.5">
        <span className="block text-[11px] font-semibold text-[#6B7280]">
          Ընթացիկ (հին) էլ․ հասցե
        </span>
        <span className="text-xs font-bold text-[#1A2433]">{currentEmail}</span>
      </div>

      <div>
        <label htmlFor="email-change-password" className="mb-1 block text-xs font-semibold text-[#374151]">
          Ընթացիկ գաղտնաբառ
        </label>
        <input
          id="email-change-password"
          name="passwordCurrent"
          type="password"
          autoComplete="current-password"
          required
          value={passwordCurrent}
          onChange={(e) => onPasswordChange(e.target.value)}
          className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
        />
      </div>

      {mfaEnabled && (
        <div>
          <label htmlFor="email-change-totp" className="mb-1 block text-xs font-semibold text-[#374151]">
            Google Authenticator-ի 6-նիշանոց կոդ
          </label>
          <input
            id="email-change-totp"
            name="totpCode"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            value={totpCode}
            onChange={(e) => onTotpChange(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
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
  )
}

interface VerifyCodeStepProps {
  currentEmail: string
  maskedEmail: string
  deliveryChannel: 'email' | 'console'
  otpCode: string
  cooldown: number
  busy: boolean
  error: string | null
  onOtpChange: (value: string) => void
  onResend: () => void
  onCancel: () => void
  onSubmit: (e: FormEvent) => void
}

export function VerifyCodeStep({
  currentEmail,
  maskedEmail,
  deliveryChannel,
  otpCode,
  cooldown,
  busy,
  error,
  onOtpChange,
  onResend,
  onCancel,
  onSubmit,
}: VerifyCodeStepProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-3.5">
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
        <label htmlFor="email-change-otp" className="mb-1 block text-xs font-semibold text-[#374151]">
          Հաստատման կոդ (6 նիշ)
        </label>
        <input id="email-change-otp" name="otpCode" type="text" inputMode="numeric" autoComplete="one-time-code"
          maxLength={6}
          required
          value={otpCode}
          onChange={(e) => onOtpChange(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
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
          onClick={onResend}
          className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-50"
        >
          {cooldown > 0 ? `Կրկին ուղարկել (${cooldown}վ)` : 'Կրկին ուղարկել'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="ml-auto rounded-lg px-3 py-2 text-xs font-semibold text-[#6B7280] hover:text-[#1A2433]"
        >
          Չեղարկել
        </button>
      </div>
    </form>
  )
}

interface ConfirmEmailStepProps {
  newEmail: string
  newEmailConfirm: string
  busy: boolean
  error: string | null
  onNewEmailChange: (value: string) => void
  onNewEmailConfirmChange: (value: string) => void
  onCancel: () => void
  onSubmit: (e: FormEvent) => void
}

export function ConfirmEmailStep({
  newEmail,
  newEmailConfirm,
  busy,
  error,
  onNewEmailChange,
  onNewEmailConfirmChange,
  onCancel,
  onSubmit,
}: ConfirmEmailStepProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-3.5">
      <div className="flex items-center gap-2 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3.5 py-2.5 text-xs font-semibold text-[#0E9F5A]">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>Հին էլ․ հասցեն հաստատված է։ Այժմ մուտքագրեք նոր էլ․ հասցեն։</span>
      </div>

      <div>
        <label htmlFor="email-change-new" className="mb-1 block text-xs font-semibold text-[#374151]">
          Նոր էլ․ հասցե
        </label>
        <input id="email-change-new" name="newEmail" type="email" autoComplete="email" required
          value={newEmail}
          onChange={(e) => onNewEmailChange(e.target.value)}
          placeholder="name@example.com"
          className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
        />
      </div>

      <div>
        <label htmlFor="email-change-confirm" className="mb-1 block text-xs font-semibold text-[#374151]">
          Կրկնել նոր էլ․ հասցեն
        </label>
        <input id="email-change-confirm" name="newEmailConfirm" type="email" autoComplete="email" required
          value={newEmailConfirm}
          onChange={(e) => onNewEmailConfirmChange(e.target.value)}
          placeholder="name@example.com"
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
          onClick={onCancel}
          className="ml-auto rounded-lg px-3 py-2 text-xs font-semibold text-[#6B7280] hover:text-[#1A2433]"
        >
          Չեղարկել
        </button>
      </div>
    </form>
  )
}
