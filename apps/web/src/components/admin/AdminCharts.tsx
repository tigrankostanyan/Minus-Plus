import { useId, useState, type ReactNode } from 'react'
import { formatDram } from '~/utils/format'

export type GradientVariant = 'emerald' | 'blue' | 'purple' | 'orange'

const VARIANT_CLASSES: Record<GradientVariant, string> = {
  emerald:
    'bg-gradient-to-br from-[#10C971] to-[#059E56] shadow-[0_14px_28px_-10px_rgba(16,185,129,0.45)]',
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
      className={`relative flex flex-col justify-between overflow-hidden rounded-[22px] p-5 text-white transition-transform duration-200 hover:-translate-y-0.5 ${VARIANT_CLASSES[variant]}`}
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
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-xs">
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

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1]

    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
  }
  return d
}

export function SmoothAreaChart({
  data,
  height = 220,
}: {
  data: Array<{ date: string; revenue: number; orders: number }>
  height?: number
}) {
  const gradId = useId().replace(/:/g, '')
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  if (!data || data.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center text-xs text-[#64748B]">
        Տվյալներ դեռ չկան
      </div>
    )
  }

  let peakIdx = data.length - 1
  for (let i = 0; i < data.length; i++) {
    if (data[i].revenue >= data[peakIdx].revenue) peakIdx = i
  }
  const activeIdx = hoveredIdx !== null ? Math.min(hoveredIdx, data.length - 1) : peakIdx

  const vbW = 540
  const vbH = height
  const padL = 16
  const padR = 64
  const padT = 26
  const padB = 30
  const plotW = vbW - padL - padR
  const plotH = vbH - padT - padB

  const rawMax = Math.max(...data.map((d) => d.revenue))
  const maxVal = rawMax > 0 ? Math.ceil(rawMax * 1.15) : 1000

  const coords = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padL + plotW / 2
        : padL + (idx / (data.length - 1)) * plotW
    const ratio = maxVal > 0 ? d.revenue / maxVal : 0
    const y = padT + plotH - ratio * plotH
    return { x, y, ...d }
  })

  const linePath = buildSmoothPath(coords)
  const lastCoord = coords[coords.length - 1]
  const firstCoord = coords[0]
  const areaPath = `${linePath} L ${lastCoord.x.toFixed(2)} ${(padT + plotH).toFixed(2)} L ${firstCoord.x.toFixed(2)} ${(padT + plotH).toFixed(2)} Z`

  const gridSteps = [0, 0.33, 0.66, 1]
  const active = coords[activeIdx]

  const formatShortTick = (val: number) => {
    if (val === 0) return '0'
    if (val >= 1000) return `${Math.round(val / 1000)}k`
    return String(Math.round(val))
  }

  const tooltipLeftPct = (active.x / vbW) * 100
  const tooltipTopPct = Math.max(8, (active.y / vbH) * 100 - 16)

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Վաճառքների գրաֆիկ"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10C971" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10C971" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridSteps.map((step) => {
          const y = padT + plotH - step * plotH
          const tickVal = step * maxVal
          return (
            <g key={step}>
              <line
                x1={padL}
                y1={y}
                x2={vbW - padR}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={vbW - padR + 10}
                y={y + 4}
                fontSize="11"
                fill="#94A3B8"
                fontWeight="600"
              >
                {formatShortTick(tickVal)}
              </text>
            </g>
          )
        })}

        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke="#10C971"
          strokeWidth="2.75"
          strokeLinecap="round"
        />

        <line
          x1={active.x}
          y1={padT}
          x2={active.x}
          y2={padT + plotH}
          stroke="#94A3B8"
          strokeDasharray="3 3"
          strokeWidth="1.2"
        />

        {coords.map((pt, idx) => {
          const isActive = idx === activeIdx
          return (
            <g key={pt.date}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 5.5 : 3}
                fill={isActive ? '#10C971' : '#FFFFFF'}
                stroke="#10C971"
                strokeWidth={isActive ? 2.5 : 1.75}
              />
              <text
                x={pt.x}
                y={vbH - 6}
                textAnchor="middle"
                fontSize="11"
                fill={isActive ? '#0F172A' : '#94A3B8'}
                fontWeight={isActive ? '700' : '500'}
              >
                {pt.date}
              </text>
              <rect
                x={pt.x - plotW / Math.max(2, data.length * 2)}
                y={padT - 8}
                width={plotW / Math.max(1, data.length)}
                height={plotH + 34}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx(idx)}
              />
            </g>
          )
        })}
      </svg>

      <div
        style={{
          left: `clamp(16%, ${tooltipLeftPct}%, 80%)`,
          top: `${tooltipTopPct}%`,
        }}
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#334155] px-3 py-1 text-[11px] font-bold whitespace-nowrap text-white shadow-md transition-all duration-150"
      >
        {formatDram(active.revenue)} · {active.orders} պատվ․
      </div>
    </div>
  )
}

export function CategoryDonutChart({
  data,
  centerLabel = 'Ապրանք',
}: {
  data: Array<{ name: string; value: number; color: string }>
  centerLabel?: string
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null)
  const nonZero = data.filter((d) => d.value > 0)
  const total = nonZero.reduce((sum, d) => sum + d.value, 0)

  if (nonZero.length === 0 || total === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-[#64748B]">
        Կատեգորիաների տվյալներ չկան
      </div>
    )
  }

  const size = 168
  const cx = size / 2
  const cy = size / 2
  const radius = 58
  const circumference = 2 * Math.PI * radius
  const gap = nonZero.length > 1 ? 4 : 0

  let cumulative = 0
  const segments = nonZero.map((item, idx) => {
    const pct = item.value / total
    const arcLen = Math.max(2, pct * circumference - gap)
    const offset = -cumulative * circumference
    cumulative += pct
    return { ...item, idx, pct: Math.round(pct * 100), arcLen, offset }
  })

  const activeItem = activeIdx !== null ? segments[activeIdx] : null

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-between">
      <div className="relative shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth="22"
          />
          <g transform={`rotate(-90 ${cx} ${cy})`}>
            {segments.map((seg) => {
              const isHighlighted = activeIdx === null || activeIdx === seg.idx
              return (
                <circle
                  key={seg.name}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={seg.color || '#10C971'}
                  strokeWidth={activeIdx === seg.idx ? 25 : 22}
                  strokeDasharray={`${seg.arcLen} ${circumference}`}
                  strokeDashoffset={seg.offset}
                  strokeLinecap="round"
                  opacity={isHighlighted ? 1 : 0.35}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setActiveIdx(seg.idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                />
              )
            })}
          </g>
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-extrabold text-[#0F172A]">
            {activeItem ? activeItem.value : total}
          </span>
          <span className="max-w-[84px] truncate text-[11px] font-semibold text-[#64748B]">
            {activeItem ? activeItem.name : centerLabel}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5">
        {segments.map((seg) => (
          <div
            key={seg.name}
            onMouseEnter={() => setActiveIdx(seg.idx)}
            onMouseLeave={() => setActiveIdx(null)}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-1 text-xs transition-colors hover:bg-[#F8FAFC]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: seg.color || '#10C971' }}
              />
              <span className="truncate font-medium text-[#334155]">{seg.name}</span>
            </span>
            <span className="shrink-0 font-bold text-[#0F172A]">{seg.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}
