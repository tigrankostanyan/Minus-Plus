import { AlertTriangle, Check, Copy, Download } from 'lucide-react'

interface TwoFactorRecoveryCodesPanelProps {
  recoveryCodes: string[]
  copiedCodes: boolean
  onCopy: () => void
  onDownload: () => void
  onDismiss: () => void
}

export function TwoFactorRecoveryCodesPanel({
  recoveryCodes,
  copiedCodes,
  onCopy,
  onDownload,
  onDismiss,
}: TwoFactorRecoveryCodesPanelProps) {
  return (
    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <p className="text-xs font-bold text-amber-900">
            Պահպանեք վերականգնման կոդերը (ցուցադրվում են միայն մեկ անգամ)
          </p>
          <p className="mt-0.5 text-[11px] text-amber-800">
            Եթե կորցնեք հասանելիությունը Google Authenticator-ին, այս մեկանգամյա կոդերով կարող եք մուտք գործել։
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {recoveryCodes.map((code) => (
          <div
            key={code}
            className="rounded-lg border border-amber-200/80 bg-white px-2.5 py-1.5 text-center font-mono text-xs font-bold tracking-wider text-[#1A2433]"
          >
            {code}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60"
        >
          {copiedCodes ? (
            <Check className="h-3.5 w-3.5 text-[#0E9F5A]" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span>Պատճենել կոդերը</span>
        </button>
        <button
          type="button"
          onClick={onDownload}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Ներբեռնել (.txt)</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="ml-auto rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-950"
        >
          Պահպանել եմ, փակել
        </button>
      </div>
    </div>
  )
}
