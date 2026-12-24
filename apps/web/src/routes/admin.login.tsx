import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { LoginCredentialsForm } from '~/components/admin/loginPage/LoginCredentialsForm'
import { LoginForgotPasswordForm } from '~/components/admin/loginPage/LoginForgotPasswordForm'
import { LoginMfaForm } from '~/components/admin/loginPage/LoginMfaForm'
import { useAdminLogin } from '~/components/admin/loginPage/useAdminLogin'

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
  const { redirect } = Route.useSearch()
  const login = useAdminLogin(redirect)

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
          login.phase === 'success' ? 'scale-[0.99] opacity-90' : 'opacity-100'
        }`}
      >
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-7 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] sm:p-9">
          {login.step === 'credentials' ? (
            <LoginCredentialsForm
              showLoginLogo={login.showLoginLogo}
              resolvedLogoSrc={login.resolvedLogoSrc}
              onLogoError={login.onLogoError}
              email={login.email}
              onEmailChange={login.setEmail}
              onEmailBlur={() => login.setEmail((v) => v.trim())}
              password={login.password}
              onPasswordChange={login.setPassword}
              showPassword={login.showPassword}
              onToggleShowPassword={() => login.setShowPassword((prev) => !prev)}
              phase={login.phase}
              onOpenForgotPassword={login.openForgotPassword}
              onSubmit={login.handleSubmit}
            />
          ) : login.step === 'forgot' ? (
            <LoginForgotPasswordForm
              email={login.email}
              onEmailChange={login.setEmail}
              onEmailBlur={() => login.setEmail((v) => v.trim())}
              busy={login.forgot.resetBusy}
              cooldown={login.forgot.resetCooldown}
              onSubmit={login.handleForgotSubmit}
              onBackToCredentials={login.handleBackToCredentials}
            />
          ) : (
            <LoginMfaForm
              useRecoveryMode={login.useRecoveryMode}
              onToggleRecoveryMode={login.toggleRecoveryMode}
              mfaInputRef={login.mfaInputRef}
              mfaCode={login.mfaCode}
              onMfaCodeChange={login.setMfaCode}
              recoveryCode={login.recoveryCode}
              onRecoveryCodeChange={login.setRecoveryCode}
              phase={login.phase}
              error={login.error}
              onSubmit={login.handleMfaSubmit}
              onBackToCredentials={login.handleBackToCredentials}
            />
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
