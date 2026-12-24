import type { FormEvent } from 'react'
import { CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react'
import type { LoginPhase } from './useAdminLogin'

interface LoginCredentialsFormProps {
  showLoginLogo: boolean
  resolvedLogoSrc: string | null
  onLogoError: () => void
  email: string
  onEmailChange: (value: string) => void
  onEmailBlur: () => void
  password: string
  onPasswordChange: (value: string) => void
  showPassword: boolean
  onToggleShowPassword: () => void
  phase: LoginPhase
  onOpenForgotPassword: () => void
  onSubmit: (e: FormEvent) => Promise<void>
}

export function LoginCredentialsForm({
  showLoginLogo,
  resolvedLogoSrc,
  onLogoError,
  email,
  onEmailChange,
  onEmailBlur,
  password,
  onPasswordChange,
  showPassword,
  onToggleShowPassword,
  phase,
  onOpenForgotPassword,
  onSubmit,
}: LoginCredentialsFormProps) {
  return (
    <>
      <div className="flex flex-col items-center text-center">
        {showLoginLogo ? (
          <img
            src={resolvedLogoSrc!}
            alt="Plus-Minus"
            onError={onLogoError}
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

      <form method="post" onSubmit={onSubmit} className="mt-6 space-y-4">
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
              onChange={(e) => onEmailChange(e.target.value)}
              onBlur={onEmailBlur}
              placeholder="name@example.com"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2.5 pr-3.5 pl-10 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold text-[#374151]"
            >
              Գաղտնաբառ
            </label>
            <button
              type="button"
              disabled={phase !== 'idle'}
              onClick={onOpenForgotPassword}
              className="text-[11px] font-semibold text-[#0E9F5A] transition-colors hover:underline disabled:opacity-50"
            >
              Մոռացե՞լ եք գաղտնաբառը
            </button>
          </div>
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
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2.5 pr-10 pl-10 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
            />
            <button
              type="button"
              onClick={onToggleShowPassword}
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
              <span>Մուտք է գործվում…</span>
            </>
          ) : phase === 'success' ? (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>Մուտքը հաստատվեց…</span>
            </>
          ) : (
            <span>Մուտք գործել</span>
          )}
        </button>
      </form>
    </>
  )
}
