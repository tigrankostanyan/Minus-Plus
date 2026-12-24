import type { FormEvent } from 'react'
import { Loader2, Mail, MailCheck } from 'lucide-react'

interface LoginForgotPasswordFormProps {
  email: string
  onEmailChange: (value: string) => void
  onEmailBlur: () => void
  busy: boolean
  cooldown: number
  onSubmit: (e: FormEvent) => Promise<void>
  onBackToCredentials: () => void
}

export function LoginForgotPasswordForm({
  email,
  onEmailChange,
  onEmailBlur,
  busy,
  cooldown,
  onSubmit,
  onBackToCredentials,
}: LoginForgotPasswordFormProps) {
  return (
    <>
      <div className="flex flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]">
          <MailCheck className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-[#1A2433]">
          Գաղտնաբառի վերականգնում
        </h1>
        <p className="mt-1 text-xs text-[#6B7280]">
          Մուտքագրեք Ձեր էլ․ հասցեն՝ վերականգնման հղում ստանալու համար
        </p>
      </div>

      <form method="post" onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="reset-request-email"
            className="mb-1.5 block text-xs font-semibold text-[#374151]"
          >
            Էլ․ հասցե
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              id="reset-request-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={busy}
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              onBlur={onEmailBlur}
              placeholder="name@example.com"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2.5 pr-3.5 pl-10 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy || cooldown > 0}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] py-3 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.55)] transition-all duration-200 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-65"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Ուղարկվում է…</span>
            </>
          ) : cooldown > 0 ? (
            <span>Կրկին ուղարկել ({cooldown}վ)</span>
          ) : (
            <span>Ուղարկել հղումը</span>
          )}
        </button>

        <div className="pt-1 text-center">
          <button
            type="button"
            disabled={busy}
            onClick={onBackToCredentials}
            className="text-xs font-semibold text-[#6B7280] transition-colors hover:text-[#1A2433]"
          >
            Վերադառնալ մուտքի էջ
          </button>
        </div>
      </form>
    </>
  )
}
