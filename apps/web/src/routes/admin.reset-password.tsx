import { useEffect, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { ResetClosedView } from '~/components/admin/resetPassword/ResetClosedView'
import {
  ResetNewPasswordStep,
  ResetSuccessView,
  ResetVerifyCodeStep,
} from '~/components/admin/resetPassword/ResetPasswordSteps'
import { usePasswordReset } from '~/components/admin/resetPassword/usePasswordReset'
import { getSiteLogoUrl } from '~/lib/media'
import { getSiteSettings } from '~/services/adminApi'
import {
  hasLiveSiteLogoOverride,
  setLiveSiteLogoUrl,
  useLiveSiteLogoUrl,
} from '~/store/siteLogoStore'

export const Route = createFileRoute('/admin/reset-password')({
  validateSearch: (search: Record<string, unknown>): { token?: string } => ({
    token: typeof search.token === 'string' ? search.token.trim() : undefined,
  }),
  head: () => ({
    meta: [
      { title: 'Գաղտնաբառի վերականգնում | Plus-Minus' },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: AdminResetPasswordPage,
})

function AdminResetPasswordPage() {
  const { token } = Route.useSearch()
  const reset = usePasswordReset(token)
  const liveLogoUrl = useLiveSiteLogoUrl()
  const [failedLogoSrc, setFailedLogoSrc] = useState<string | null>(null)

  useEffect(() => {
    if (hasLiveSiteLogoOverride()) return
    let cancelled = false
    void getSiteSettings()
      .then((data) => {
        if (!cancelled) setLiveSiteLogoUrl(getSiteLogoUrl(data))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const resolvedLogoSrc = liveLogoUrl || null
  const showLogo = Boolean(resolvedLogoSrc && failedLogoSrc !== resolvedLogoSrc)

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

      <div className="relative w-full max-w-[430px]">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-7 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] sm:p-9">
          <div className="mb-5 flex justify-center">
            {showLogo ? (
              <img
                src={resolvedLogoSrc!}
                alt="Plus-Minus"
                onError={() => {
                  if (resolvedLogoSrc) setFailedLogoSrc(resolvedLogoSrc)
                }}
                className="h-11 w-auto object-contain select-none"
              />
            ) : (
              <span className="select-none text-2xl font-extrabold tracking-[-0.03em] text-[#0E9F5A]">
                Plus-Minus
              </span>
            )}
          </div>

          {reset.step === 'validating' ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#0E9F5A]" />
              <p className="text-xs font-semibold text-[#6B7280]">
                Ստուգվում է վերականգնման հղումը…
              </p>
            </div>
          ) : reset.step === 'verify_code' ? (
            <ResetVerifyCodeStep
              maskedEmail={reset.maskedEmail}
              remainingSeconds={reset.remainingSeconds}
              code={reset.code}
              onCodeChange={reset.setCode}
              busy={reset.busy}
              error={reset.error}
              onSubmit={reset.handleVerifyCode}
            />
          ) : reset.step === 'new_password' ? (
            <ResetNewPasswordStep
              remainingSeconds={reset.remainingSeconds}
              password={reset.password}
              onPasswordChange={reset.setPassword}
              passwordConfirm={reset.passwordConfirm}
              onPasswordConfirmChange={reset.setPasswordConfirm}
              showPassword={reset.showPassword}
              onToggleShowPassword={reset.toggleShowPassword}
              showPasswordConfirm={reset.showPasswordConfirm}
              onToggleShowPasswordConfirm={reset.toggleShowPasswordConfirm}
              busy={reset.busy}
              error={reset.error}
              onSubmit={reset.handleConfirmPassword}
            />
          ) : reset.step === 'success' ? (
            <ResetSuccessView />
          ) : (
            <ResetClosedView
              reason={reset.closedReason}
              requestEmail={reset.requestEmail}
              onRequestEmailChange={reset.setRequestEmail}
              requestBusy={reset.requestBusy}
              requestNotice={reset.requestNotice}
              requestError={reset.requestError}
              onRequestSubmit={reset.handleRequestNewLink}
            />
          )}
        </div>

        <div className="mt-5 text-center">
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] transition-colors hover:text-[#0E9F5A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Վերադառնալ մուտքի էջ</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
