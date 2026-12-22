import { useState } from 'react'

export function CategoryDonutChart({
  data,
  centerLabel = 'Ապրանք',
}: {
  data: Array<{ name: string; value: number; color: string }>
  centerLabel?: string
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null)
  const nonZero = [...data].filter((d) => d.value > 0).sort((a, b) => b.value - a.value)
  const total = nonZero.reduce((sum, d) => sum + d.value, 0)

  if (nonZero.length === 0 || total === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-[#64748B]">
        Կատեգորիաների տվյալներ չկան
      </div>
    )
  }

  const size = 192
  const cx = size / 2
  const cy = size / 2
  const radius = 72
  const circumference = 2 * Math.PI * radius
  const gap = nonZero.length > 1 ? 3 : 0

  let cumulative = 0
  const segments = nonZero.map((item, idx) => {
    const ratio = item.value / total
    const arcLen = Math.max(2, ratio * circumference - gap)
    const offset = -cumulative * circumference
    cumulative += ratio
    return {
      ...item,
      idx,
      ratio,
      pct: Math.round(ratio * 100),
      arcLen,
      offset,
    }
  })

  const activeItem = activeIdx !== null ? segments[activeIdx] : null

  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-6">
      <div className="relative shrink-0">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label="Ապրանքների բաշխումն ըստ բաժինների"
        >
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth="20"
          />
          <g transform={`rotate(-90 ${cx} ${cy})`}>
            {segments.map((seg) => {
              const isActive = activeIdx === seg.idx
              const isDimmed = activeIdx !== null && !isActive
              return (
                <circle
                  key={seg.name}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={seg.color || '#1FD37F'}
                  strokeWidth={isActive ? 24 : 20}
                  strokeDasharray={`${seg.arcLen} ${circumference}`}
                  strokeDashoffset={seg.offset}
                  strokeLinecap="butt"
                  opacity={isDimmed ? 0.3 : 1}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setActiveIdx(seg.idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                />
              )
            })}
          </g>
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          <span className="text-[26px] font-extrabold leading-none tracking-tight text-[#1A2433] tabular-nums">
            {(activeItem ? activeItem.value : total).toLocaleString('en-US')}
          </span>
          <span className="mt-1 max-w-[110px] truncate text-[11px] font-semibold text-[#64748B]">
            {activeItem ? activeItem.name : centerLabel}
          </span>
          {activeItem && (
            <span className="mt-0.5 text-[11px] font-bold text-[#0E9F5A] tabular-nums">
              {activeItem.pct}%
            </span>
          )}
        </div>
      </div>

      <div className="w-full min-w-0 space-y-1.5">
        {segments.map((seg) => {
          const isActive = activeIdx === seg.idx
          return (
            <div
              key={seg.name}
              onMouseEnter={() => setActiveIdx(seg.idx)}
              onMouseLeave={() => setActiveIdx(null)}
              className={`cursor-pointer rounded-lg px-2.5 py-2 transition-colors ${
                isActive ? 'bg-[#F3FDF8]' : 'hover:bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                    style={{ backgroundColor: seg.color || '#1FD37F' }}
                  />
                  <span className="truncate font-semibold text-[#334155]">{seg.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 tabular-nums">
                  <span className="text-[11px] font-medium text-[#64748B]">
                    {seg.value.toLocaleString('en-US')}
                  </span>
                  <span className="w-9 text-right font-bold text-[#1A2433]">{seg.pct}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(2, seg.ratio * 100)}%`,
                    backgroundColor: seg.color || '#1FD37F',
                    opacity: activeIdx === null || isActive ? 1 : 0.4,
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
