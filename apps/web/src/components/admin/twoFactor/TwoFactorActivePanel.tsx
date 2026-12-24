import type { FormEvent } from 'react'
import { KeyRound, Loader2, RefreshCw, ShieldOff } from 'lucide-react'
import type { MfaStatusResponse } from '~/services/adminApi'
import type { TwoFactorActionMode } from './useTwoFactorState'

interface TwoFactorActivePanelProps {
  mfaStatus: MfaStatusResponse | null
  actionMode: TwoFactorActionMode
  actionPassword: string
  actionCode: string
  busy: boolean
  error: string | null
  onToggleMode: (mode: 'regenerate' | 'disable') => void
  onPasswordChange: (value: string) => void
  onCodeChange: (value: string) => void
  onCancelAction: () => void
  onSubmitAction: (e: FormEvent) => void
}

export function TwoFactorActivePanel({
  mfaStatus,
  actionMode,
  actionPassword,
  actionCode,
  busy,
  error,
  onToggleMode,
  onPasswordChange,
  onCodeChange,
  onCancelAction,
  onSubmitAction,
}: TwoFactorActivePanelProps) {
  return (
    <div className="space-y-3 rounded-lg border border-[#A8EDCC] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="space-y-0.5">
          <p className="font-semibold text-[#1A2433]">
            Google Authenticator-ը ակտիվ է
          </p>
          <p className="text-[#6B7280]">
            Միացված է՝{' '}
            {mfaStatus?.enrolledAt
              ? new Date(mfaStatus.enrolledAt).toLocaleString('hy-AM')
              : '—'}
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#F3FDF8] px-3 py-1.5 text-xs font-semibold text-[#0E9F5A]">
          <KeyRound className="h-3.5 w-3.5" />
          <span>Մնացած վերականգնման կոդեր՝ {mfaStatus?.recoveryCodesRemaining ?? 0}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-3">
        <button
          type="button"
          onClick={() => onToggleMode('regenerate')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Թարմացնել վերականգնման կոդերը</span>
        </button>
        <button
          type="button"
          onClick={() => onToggleMode('disable')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
        >
          <ShieldOff className="h-3.5 w-3.5" />
          <span>Անջատել 2FA-ն</span>
        </button>
      </div>

      {actionMode !== 'none' && (
        <form
          onSubmit={onSubmitAction}
          className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5"
        >
          <p className="text-xs font-bold text-[#1A2433]">
            {actionMode === 'disable'
              ? 'Անջատել երկփուլային անվտանգությունը'
              : 'Ստեղծել նոր վերականգնման կոդեր (հին կոդերը կդառնան անվավեր)'}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="admin-2fa-password" className="mb-1 block text-[11px] font-semibold text-[#374151]">
                Ընթացիկ գաղտնաբառ
              </label>
              <input
                id="admin-2fa-password"
                name="passwordCurrent"
                type="password"
                autoComplete="current-password"
                required
                value={actionPassword}
                onChange={(e) => onPasswordChange(e.target.value)}
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
              />
            </div>
            <div>
              <label htmlFor="admin-2fa-code" className="mb-1 block text-[11px] font-semibold text-[#374151]">
                Google Authenticator-ի 6-նիշանոց կոդ
              </label>
              <input
                id="admin-2fa-code"
                name="totpCode"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={actionCode}
                onChange={(e) =>
                  onCodeChange(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                }
                placeholder="000000"
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-xs font-bold tracking-[0.3em] outline-none focus:border-[#10B468]"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onCancelAction}
              className="rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#4B5563]"
            >
              Չեղարկել
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold text-white disabled:opacity-60 ${
                actionMode === 'disable'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-[#10B468] hover:bg-[#0E9F5A]'
              }`}
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {actionMode === 'disable' ? 'Հաստատել անջատումը' : 'Ստեղծել նոր կոդեր'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
