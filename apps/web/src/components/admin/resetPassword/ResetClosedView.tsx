import type { FormEvent } from 'react'
import { CheckCircle2, Clock, Loader2, Mail } from 'lucide-react'

interface ResetClosedViewProps {
  reason: string
  requestEmail: string
  onRequestEmailChange: (value: string) => void
  requestBusy: boolean
  requestNotice: string | null
  requestError: string | null
  onRequestSubmit: (e: FormEvent) => Promise<void>
}

export function ResetClosedView({
  reason,
  requestEmail,
  onRequestEmailChange,
  requestBusy,
  requestNotice,
  requestError,
  onRequestSubmit,
}: ResetClosedViewProps) {
  return (
    <>
      <div className="flex flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600">
          <Clock className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-[#1A2433]">
          Վերականգնման էջը փակվել է
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280]">
          {reason || 'Վերականգնման հղման 10 րոպե ժամկետը լրացել է կամ հղումն անվավեր է։'}
        </p>
      </div>

      <form method="post" onSubmit={onRequestSubmit} className="mt-6 space-y-3.5 border-t border-[#F3F4F6] pt-5">
        <p className="text-center text-xs font-semibold text-[#374151]">
          Պահանջել նոր վերականգնման հղում
        </p>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="email"
            required
            disabled={requestBusy}
            value={requestEmail}
            onChange={(e) => onRequestEmailChange(e.target.value)}
            placeholder="name@example.com"
            className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2.5 pr-3.5 pl-10 text-sm text-[#1A2433] outline-none transition-colors focus:border-[#10B468] focus:ring-3 focus:ring-[#10B468]/15 disabled:bg-[#F9FAFB]"
          />
        </div>

        {requestNotice && (
          <div className="flex items-start gap-2 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3 py-2 text-xs text-[#0E7A45]">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0E9F5A]" />
            <span>{requestNotice}</span>
          </div>
        )}

        {requestError && (
          <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
            {requestError}
          </p>
        )}

        <button
          type="submit"
          disabled={requestBusy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.55)] transition-all duration-200 hover:brightness-105 disabled:opacity-70"
        >
          {requestBusy && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Ուղարկել նոր հղում</span>
        </button>
      </form>
    </>
  )
}
