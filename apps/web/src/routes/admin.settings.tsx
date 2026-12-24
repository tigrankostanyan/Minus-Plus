import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { LogOut, ShieldCheck } from 'lucide-react'
import { AdminEmailChangeCard } from '~/components/admin/AdminEmailChangeCard'
import { AdminNotificationsIntegrationCard } from '~/components/admin/AdminNotificationsIntegrationCard'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { AdminTwoFactorCard } from '~/components/admin/AdminTwoFactorCard'
import { ConfirmDialog } from '~/components/admin/AdminUi'
import { SiteLogoCard } from '~/components/admin/settingsPage/SiteLogoCard'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import {
  getMfaStatus,
  updateMyPassword,
  type MfaStatusResponse,
} from '~/services/adminApi'

export const Route = createFileRoute('/admin/settings')({
  component: AdminSettingsPage,
})

function AdminSettingsPage() {
  const navigate = useNavigate()
  const { user, refreshUser, logoutAll } = useAdminAuth()
  const { showToast } = useToastActions()

  const [saving, setSaving] = useState(false)
  const [logoutAllOpen, setLogoutAllOpen] = useState(false)
  const [loggingOutAll, setLoggingOutAll] = useState(false)

  // Security / password change & 2FA
  const [passwordCurrent, setPasswordCurrent] = useState('')
  const [passwordNew, setPasswordNew] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [passwordTotpCode, setPasswordTotpCode] = useState('')
  const [securityError, setSecurityError] = useState<string | null>(null)
  const [mfaStatus, setMfaStatus] = useState<MfaStatusResponse | null>(null)
  const [mfaLoading, setMfaLoading] = useState(true)

  const loadMfaStatus = useCallback(async () => {
    setMfaLoading(true)
    try {
      const status = await getMfaStatus()
      setMfaStatus(status)
    } catch {
      // Keep UI functional even if status check fails transiently
    } finally {
      setMfaLoading(false)
    }
  }, [])

  const refreshSecurityState = useCallback(async () => {
    await Promise.all([refreshUser(), loadMfaStatus()])
  }, [refreshUser, loadMfaStatus])

  useEffect(() => {
    void loadMfaStatus()
  }, [loadMfaStatus])

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSecurityError(null)
    if (passwordNew.length < 8) {
      setSecurityError('Նոր գաղտնաբառը պետք է պարունակի առնվազն 8 նիշ')
      return
    }
    if (passwordNew !== passwordConfirm) {
      setSecurityError('Նոր գաղտնաբառերը չեն համընկնում')
      return
    }
    const cleanTotp = passwordTotpCode.replace(/\s+/g, '')
    if (mfaStatus?.enabled && !/^\d{6}$/.test(cleanTotp)) {
      setSecurityError('Մուտքագրեք Google Authenticator-ի 6-նիշանոց կոդը')
      return
    }
    setSaving(true)
    try {
      await updateMyPassword({
        passwordCurrent,
        password: passwordNew,
        totpCode: mfaStatus?.enabled ? cleanTotp : undefined,
      })
      setPasswordCurrent('')
      setPasswordNew('')
      setPasswordConfirm('')
      setPasswordTotpCode('')
      showToast('Գաղտնաբառը հաջողությամբ թարմացվեց')
      void refreshSecurityState()
    } catch (err) {
      setSecurityError(err instanceof Error ? err.message : 'Չհաջողվեց փոխել գաղտնաբառը')
    } finally {
      setSaving(false)
    }
  }

  const handleLogoutAll = async () => {
    if (loggingOutAll) return
    setLoggingOutAll(true)
    try {
      await logoutAll()
      setLogoutAllOpen(false)
      showToast('Բոլոր սեսիաները դադարեցվեցին')
      void navigate({ to: '/admin/login', replace: true })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Չհաջողվեց դուրս գալ սարքերից', 'Սխալ')
    } finally {
      setLoggingOutAll(false)
    }
  }

  return (
    <AdminPageReveal loading={false} label="Բեռնվում են կարգավորումները…">
      <div className="space-y-5">
        <SiteLogoCard />

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <AdminNotificationsIntegrationCard mode="telegram" />
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-6">
              <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A8EDCC] bg-[#F3FDF8] p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#0E9F5A] shadow-xs">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#1A2433]">{user?.name}</p>
                      <p className="text-xs text-[#4B5563]">{user?.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-lg px-3 py-1 text-[11px] font-bold ${
                        mfaStatus?.enabled
                          ? 'bg-[#0E9F5A] text-white'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {mfaStatus?.enabled ? '2FA միացված է' : '2FA անջատված է'}
                    </span>
                    <span className="rounded-lg bg-white px-3 py-1 text-[11px] font-bold text-[#0E9F5A]">
                      Ադմին
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
                  <p className="text-xs font-semibold text-[#1A2433]">Ակտիվ սեսիաներ</p>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    Եթե կասկածում եք, որ այլ սարքից մուտք է կատարվել, կարող եք միանգամից դադարեցնել բոլոր սեսիաները։
                  </p>
                  <button
                    type="button"
                    onClick={() => setLogoutAllOpen(true)}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Դուրս գալ բոլոր սարքերից</span>
                  </button>
                </div>
              </div>

              <AdminTwoFactorCard
                mfaStatus={mfaStatus}
                loadingStatus={mfaLoading}
                onStatusChange={refreshSecurityState}
              />
            </div>

            <div className="space-y-6">
              <AdminEmailChangeCard
                currentEmail={user?.email || ''}
                mfaEnabled={Boolean(mfaStatus?.enabled)}
                onEmailChanged={refreshSecurityState}
              />

              <form
                onSubmit={handleUpdatePassword}
                className="space-y-3.5 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5"
              >
                <h3 className="text-sm font-bold text-[#1A2433]">Փոխել գաղտնաբառը</h3>
                <div>
                  <label htmlFor="admin-password-current" className="mb-1 block text-xs font-semibold text-[#374151]">
                    Ընթացիկ գաղտնաբառ
                  </label>
                  <input
                    id="admin-password-current"
                    name="passwordCurrent"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={passwordCurrent}
                    onChange={(e) => setPasswordCurrent(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-password-new" className="mb-1 block text-xs font-semibold text-[#374151]">
                    Նոր գաղտնաբառ
                  </label>
                  <input
                    id="admin-password-new"
                    name="passwordNew"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={passwordNew}
                    onChange={(e) => setPasswordNew(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-password-confirm" className="mb-1 block text-xs font-semibold text-[#374151]">
                    Կրկնել նոր գաղտնաբառը
                  </label>
                  <input
                    id="admin-password-confirm"
                    name="passwordConfirm"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                {mfaStatus?.enabled && (
                  <div>
                    <label htmlFor="admin-password-totp" className="mb-1 block text-xs font-semibold text-[#374151]">
                      Google Authenticator-ի 6-նիշանոց կոդը
                    </label>
                    <input
                      id="admin-password-totp"
                      name="totpCode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      maxLength={6}
                      value={passwordTotpCode}
                      onChange={(e) =>
                        setPasswordTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="000000"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-sm font-bold tracking-[0.35em] outline-none focus:border-[#10B468]"
                    />
                  </div>
                )}
                {securityError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
                    {securityError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#10B468] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
                >
                  {saving ? 'Թարմացվում է…' : 'Թարմացնել գաղտնաբառը'}
                </button>
              </form>
            </div>
          </div>
        </div>

        <ConfirmDialog
          open={logoutAllOpen}
          title="Դուրս գալ բոլոր սարքերից"
          description="Բոլոր ակտիվ սեսիաները կդադարեցվեն և անհրաժեշտ կլինի կրկին մուտք գործել։"
          confirmLabel="Դուրս գալ"
          loading={loggingOutAll}
          onConfirm={() => void handleLogoutAll()}
          onClose={() => setLogoutAllOpen(false)}
        />
      </div>
    </AdminPageReveal>
  )
}
