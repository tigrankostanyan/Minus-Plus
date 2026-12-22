import { Mail } from 'lucide-react'
import {
  ConfirmEmailStep,
  RequestCodeStep,
  VerifyCodeStep,
} from './emailChange/EmailChangeSteps'
import { useEmailChangeFlow, type EmailChangeStep } from './emailChange/useEmailChangeFlow'

interface AdminEmailChangeCardProps {
  currentEmail: string
  mfaEnabled: boolean
  onEmailChanged: () => Promise<void>
}

const STEPS: Array<{ id: EmailChangeStep; label: string }> = [
  { id: 'request', label: '1. Հին էլ․ հասցե' },
  { id: 'verify', label: '2. Կոդի հաստատում' },
  { id: 'confirm', label: '3. Նոր էլ․ հասցե' },
]

export function AdminEmailChangeCard({
  currentEmail,
  mfaEnabled,
  onEmailChanged,
}: AdminEmailChangeCardProps) {
  const flow = useEmailChangeFlow({ currentEmail, mfaEnabled, onEmailChanged })
  const currentIdx = STEPS.findIndex((s) => s.id === flow.step)

  return (
    <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[#0E9F5A] shadow-xs">
          <Mail className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#1A2433]">
            Փոխել ադմինի էլ․ հասցեն
          </h3>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Նախ կուղարկվի 6-նիշանոց կոդ հին էլ․ հասցեին՝ հաստատելու համար, որ փոփոխությունը Դուք եք կատարում։
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {STEPS.map((item, idx) => {
          const active = item.id === flow.step
          const completed = idx < currentIdx
          return (
            <div
              key={item.id}
              className={`rounded-lg border px-2.5 py-2 text-center text-[11px] font-bold transition-colors ${
                active
                  ? 'border-[#10B468] bg-[#F3FDF8] text-[#0E9F5A]'
                  : completed
                    ? 'border-[#A8EDCC] bg-white text-[#0E9F5A]'
                    : 'border-[#E5E7EB] bg-white text-[#9CA3AF]'
              }`}
            >
              {item.label}
            </div>
          )
        })}
      </div>

      {flow.step === 'request' && (
        <RequestCodeStep
          currentEmail={currentEmail}
          mfaEnabled={mfaEnabled}
          passwordCurrent={flow.passwordCurrent}
          totpCode={flow.totpCode}
          busy={flow.busy}
          error={flow.error}
          onPasswordChange={flow.setPasswordCurrent}
          onTotpChange={flow.setTotpCode}
          onSubmit={flow.handleRequestCode}
        />
      )}

      {flow.step === 'verify' && (
        <VerifyCodeStep
          currentEmail={currentEmail}
          maskedEmail={flow.maskedEmail}
          deliveryChannel={flow.deliveryChannel}
          otpCode={flow.otpCode}
          cooldown={flow.cooldown}
          busy={flow.busy}
          error={flow.error}
          onOtpChange={flow.setOtpCode}
          onResend={flow.handleResendCode}
          onCancel={flow.resetFlow}
          onSubmit={flow.handleVerifyCode}
        />
      )}

      {flow.step === 'confirm' && (
        <ConfirmEmailStep
          newEmail={flow.newEmail}
          newEmailConfirm={flow.newEmailConfirm}
          busy={flow.busy}
          error={flow.error}
          onNewEmailChange={flow.setNewEmail}
          onNewEmailConfirmChange={flow.setNewEmailConfirm}
          onCancel={flow.resetFlow}
          onSubmit={flow.handleConfirmEmail}
        />
      )}
    </div>
  )
}
