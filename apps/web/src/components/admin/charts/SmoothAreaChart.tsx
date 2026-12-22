import { useId, useState } from 'react'
import { formatDram } from '~/utils/format'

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
            <stop offset="0%" stopColor="#1FD37F" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#1FD37F" stopOpacity="0.01" />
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
          stroke="#1FD37F"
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
                fill={isActive ? '#1FD37F' : '#FFFFFF'}
                stroke="#1FD37F"
                strokeWidth={isActive ? 2.5 : 1.75}
              />
              <text
                x={pt.x}
                y={vbH - 6}
                textAnchor="middle"
                fontSize="11"
                fill={isActive ? '#1A2433' : '#94A3B8'}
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
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-lg bg-[#334155] px-3 py-1 text-[11px] font-bold whitespace-nowrap text-white shadow-md transition-all duration-150"
      >
        {formatDram(active.revenue)} · {active.orders} պատվ․
      </div>
    </div>
  )
}
