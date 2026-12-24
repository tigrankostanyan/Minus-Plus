import type { FormEvent } from 'react'
import { Check, Copy, Loader2 } from 'lucide-react'
import type { MfaEnrollResponse } from '~/services/adminApi'

interface TwoFactorEnrollFormProps {
  enrollData: MfaEnrollResponse
  verifyCode: string
  copiedSecret: boolean
  busy: boolean
  error: string | null
  onVerifyCodeChange: (value: string) => void
  onCopySecret: () => void
  onCancel: () => void
  onSubmit: (e: FormEvent) => void
}

function formatSecretGroups(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(' ') || secret
}

export function TwoFactorEnrollForm({
  enrollData,
  verifyCode,
  copiedSecret,
  busy,
  error,
  onVerifyCodeChange,
  onCopySecret,
  onCancel,
  onSubmit,
}: TwoFactorEnrollFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-lg border border-[#A8EDCC] bg-white p-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="mx-auto flex flex-col items-center rounded-xl border border-[#E5E7EB] bg-white p-3 shadow-xs">
          <img
            src={enrollData.qrCodeDataUrl}
            alt="Google Authenticator QR"
            className="h-44 w-44 rounded-lg"
          />
        </div>

        <div className="space-y-3">
          <div>
            <p className="text-xs font-bold text-[#1A2433]">
              Քայլ 1. Սկանավորեք QR կոդը
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
              Բացեք Google Authenticator հավելվածը, սեղմեք «+» և սկանավորեք QR կոդը։
            </p>
          </div>

          <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#6B7280]">
                Կամ մուտքագրեք բանալին ձեռքով
              </span>
              <button
                type="button"
                onClick={onCopySecret}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E9F5A] hover:underline"
              >
                {copiedSecret ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>Պատճենված է</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Պատճենել</span>
                  </>
                )}
              </button>
            </div>
            <p className="mt-1 font-mono text-xs font-bold tracking-wider break-all text-[#1A2433]">
              {formatSecretGroups(enrollData.secret)}
            </p>
          </div>

          <div>
            <label htmlFor="admin-2fa-enroll-code" className="mb-1 block text-xs font-bold text-[#1A2433]">
              Քայլ 2. Մուտքագրեք 6-նիշանոց կոդը
            </label>
            <input
              id="admin-2fa-enroll-code"
              name="verifyCode"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={verifyCode}
              onChange={(e) =>
                onVerifyCodeChange(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
              }
              placeholder="000000"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-center font-mono text-base font-bold tracking-[0.4em] outline-none focus:border-[#10B468]"
            />
          </div>
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F1F5F9] pt-3">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#4B5563] hover:bg-[#F9FAFB]"
        >
          Չեղարկել
        </button>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-[#10B468] px-5 py-2 text-xs font-bold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Հաստատել և միացնել</span>
        </button>
      </div>
    </form>
  )
}
