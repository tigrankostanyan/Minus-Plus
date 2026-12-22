import { Loader2, QrCode, ShieldCheck, ShieldOff, Smartphone } from 'lucide-react'
import type { MfaStatusResponse } from '~/services/adminApi'
import { TwoFactorActivePanel } from './twoFactor/TwoFactorActivePanel'
import { TwoFactorEnrollForm } from './twoFactor/TwoFactorEnrollForm'
import { TwoFactorRecoveryCodesPanel } from './twoFactor/TwoFactorRecoveryCodesPanel'
import { useTwoFactorState } from './twoFactor/useTwoFactorState'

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
  const state = useTwoFactorState(onStatusChange)
  const isEnabled = Boolean(mfaStatus?.enabled)

  return (
    <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg shadow-xs ${
              isEnabled ? 'bg-[#E6F8EF] text-[#0E9F5A]' : 'bg-amber-50 text-amber-600'
            }`}
          >
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#1A2433]">
              Երկփուլային անվտանգություն (Google Authenticator)
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Մուտքի և զգայուն գործողությունների ժամանակ պահանջվում է 6-նիշանոց կոդ Ձեր հեռախոսից։
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-bold ${
            loadingStatus
              ? 'bg-slate-100 text-slate-600'
              : isEnabled
                ? 'border border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]'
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
            {loadingStatus ? 'Ստուգվում է...' : isEnabled ? 'Միացված է' : 'Անջատված է'}
          </span>
        </span>
      </div>

      {state.recoveryCodes && (
        <TwoFactorRecoveryCodesPanel
          recoveryCodes={state.recoveryCodes}
          copiedCodes={state.copiedCodes}
          onCopy={() => void state.handleCopyRecoveryCodes()}
          onDownload={state.handleDownloadRecoveryCodes}
          onDismiss={state.dismissRecoveryCodes}
        />
      )}

      {!isEnabled && !state.enrollData && (
        <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
          <p className="text-xs leading-relaxed text-[#4B5563]">
            Ադմին պանելի առավելագույն պաշտպանության համար միացրեք{' '}
            <span className="font-semibold text-[#1A2433]">Google Authenticator</span>-ը։
            Նույնիսկ գաղտնաբառի արտահոսքի դեպքում առանց Ձեր հեռախոսի հնարավոր չի լինի մուտք գործել։
          </p>
          <button
            type="button"
            disabled={state.busy || loadingStatus}
            onClick={() => void state.handleStartEnroll()}
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#10B468] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            {state.busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <QrCode className="h-4 w-4" />
            )}
            <span>Միացնել Google Authenticator-ը</span>
          </button>
        </div>
      )}

      {!isEnabled && state.enrollData && (
        <TwoFactorEnrollForm
          enrollData={state.enrollData}
          verifyCode={state.verifyCode}
          copiedSecret={state.copiedSecret}
          busy={state.busy}
          error={state.error}
          onVerifyCodeChange={state.setVerifyCode}
          onCopySecret={() => void state.handleCopySecret()}
          onCancel={state.cancelEnroll}
          onSubmit={state.handleVerifyEnroll}
        />
      )}

      {isEnabled && (
        <TwoFactorActivePanel
          mfaStatus={mfaStatus}
          actionMode={state.actionMode}
          actionPassword={state.actionPassword}
          actionCode={state.actionCode}
          busy={state.busy}
          error={state.error}
          onToggleMode={state.toggleActionMode}
          onPasswordChange={state.setActionPassword}
          onCodeChange={state.setActionCode}
          onCancelAction={state.cancelProtectedAction}
          onSubmitAction={state.handleProtectedAction}
        />
      )}

      {!state.enrollData && state.error && state.actionMode === 'none' && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
          {state.error}
        </p>
      )}
    </div>
  )
}
