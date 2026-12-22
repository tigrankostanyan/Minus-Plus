import type { ReactNode } from 'react'

export type GradientVariant = 'emerald' | 'blue' | 'purple' | 'orange'

const VARIANT_CLASSES: Record<GradientVariant, string> = {
  emerald:
    'bg-gradient-to-br from-[#1FD37F] to-[#0E9F5A] shadow-[0_14px_28px_-10px_rgba(16,185,129,0.45)]',
  blue: 'bg-gradient-to-br from-[#1DA8EE] to-[#007BE5] shadow-[0_14px_28px_-10px_rgba(14,165,233,0.42)]',
  purple:
    'bg-gradient-to-br from-[#9D50FF] to-[#7329F5] shadow-[0_14px_28px_-10px_rgba(139,92,246,0.42)]',
  orange:
    'bg-gradient-to-br from-[#FF6E2E] to-[#EE3D0A] shadow-[0_14px_28px_-10px_rgba(249,115,22,0.42)]',
}

export function GradientKpiCard({
  title,
  value,
  icon,
  variant,
  footerLeft,
  footerRight,
  rows,
}: {
  title: string
  value: string | number
  icon: ReactNode
  variant: GradientVariant
  footerLeft?: string
  footerRight?: string | number
  rows?: Array<{ label: string; value: string | number }>
}) {
  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden rounded-xl p-5 text-white transition-transform duration-200 hover:-translate-y-0.5 ${VARIANT_CLASSES[variant]}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-white/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 -left-10 h-28 w-28 rounded-full bg-white/5"
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white/90">{title}</p>
          <p className="mt-1.5 truncate text-[26px] font-extrabold leading-tight tracking-tight sm:text-[28px]">
            {value}
          </p>
        </div>
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur-xs">
          {icon}
        </div>
      </div>

      <div className="relative mt-4 border-t border-white/20 pt-3">
        {rows && rows.length > 0 ? (
          <div className="space-y-1">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between text-[11.5px]"
              >
                <span className="text-white/85">{row.label}</span>
                <span className="font-bold text-white">{row.value}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs">
            <span className="text-white/85">{footerLeft}</span>
            <span className="font-bold text-white">{footerRight}</span>
          </div>
        )}
      </div>
    </div>
  )
}
