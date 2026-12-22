import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

export type PillTone = 'emerald' | 'amber' | 'sky' | 'rose' | 'slate'

const PILL_STYLES: Record<PillTone, string> = {
  emerald: 'bg-[#E6FCF1] text-[#0E9F5A] border-[#A7F3D0]/80',
  amber: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]/80',
  sky: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]/80',
  rose: 'bg-[#FFF1F2] text-[#E11D48] border-[#FECDD3]/80',
  slate: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
}

export function StatusPill({
  tone = 'slate',
  children,
}: {
  tone?: PillTone
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${PILL_STYLES[tone]}`}
    >
      {children}
    </span>
  )
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = 'emerald',
}: {
  label: string
  value: string | number
  hint?: string
  icon: ReactNode
  tone?: 'emerald' | 'sky' | 'amber' | 'violet'
}) {
  const iconBg = {
    emerald: 'bg-[#E6FCF1] text-[#0E9F5A]',
    sky: 'bg-[#EFF6FF] text-[#2563EB]',
    amber: 'bg-[#FFFBEB] text-[#D97706]',
    violet: 'bg-[#F5F3FF] text-[#7C3AED]',
  }[tone]

  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-[0_12px_34px_rgba(15,23,42,0.07)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#64748B]">{label}</p>
          <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#1A2433]">
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-[#64748B]">{hint}</p>}
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconBg}`}
        >
          {icon}
        </div>
      </div>
    </div>
  )
}

export interface BreadcrumbItem {
  label: string
  onClick?: () => void
}

export function AdminBreadcrumbs({
  items,
  className = '',
}: {
  items: BreadcrumbItem[]
  className?: string
}) {
  if (items.length === 0) return null
  return (
    <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-1.5 text-xs ${className}`}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1
        return (
          <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />}
            {!isLast && item.onClick ? (
              <button
                type="button"
                onClick={item.onClick}
                className="rounded-lg px-1.5 py-0.5 font-medium text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0E9F5A]"
              >
                {item.label}
              </button>
            ) : (
              <span
                aria-current={isLast ? 'page' : undefined}
                className={`px-1 py-0.5 ${
                  isLast ? 'font-bold text-[#1A2433]' : 'font-medium text-[#64748B]'
                }`}
              >
                {item.label}
              </span>
            )}
          </span>
        )
      })}
    </nav>
  )
}

const ADMIN_DATE_FORMATTER = new Intl.DateTimeFormat('hy-AM', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const ADMIN_DATE_SHORT_FORMATTER = new Intl.DateTimeFormat('hy-AM', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

export function formatAdminDate(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return ADMIN_DATE_FORMATTER.format(new Date(iso))
  } catch {
    return String(iso).slice(0, 16)
  }
}

export function formatAdminDateShort(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return ADMIN_DATE_SHORT_FORMATTER.format(new Date(iso))
  } catch {
    return String(iso).slice(0, 10)
  }
}
