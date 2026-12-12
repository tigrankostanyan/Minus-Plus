import { useEffect, useId, useMemo, useState } from 'react'
import { useStoreConfig } from '~/context/StoreConfigContext'

const DEFAULT_BRAND_NAME = 'Plus-Minus'
const MIN_DISPLAY_MS = 1750
const MAX_DISPLAY_MS = 3400
const EXIT_DURATION_MS = 480

export function extractPreloaderBrandName(companyName?: string | null): string {
  const raw = (companyName || '').trim()
  if (!raw) return DEFAULT_BRAND_NAME

  const quotedMatch = raw.match(/[«"“]([^»"”]+)[»"”]/)
  if (quotedMatch?.[1]?.trim()) {
    return quotedMatch[1].trim()
  }

  const cleaned = raw
    .replace(/\s*(առցանց\s+)?սուպերմարկետ$/i, '')
    .trim()

  return cleaned || raw
}

export function SitePreloader() {
  const { contact } = useStoreConfig()
  const uid = useId().replace(/:/g, '')

  const brandName = useMemo(
    () => extractPreloaderBrandName(contact?.companyName).toUpperCase(),
    [contact?.companyName],
  )

  const [progress, setProgress] = useState(14)
  const [exiting, setExiting] = useState(false)
  const [mounted, setMounted] = useState(true)

  const fontSize = useMemo(() => {
    const len = Math.max(brandName.length, 4)
    if (len <= 8) return 156
    if (len <= 11) return 134
    if (len <= 15) return 106
    if (len <= 20) return 82
    return 64
  }, [brandName])

  useEffect(() => {
    if (!mounted) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const minDuration = reducedMotion ? 260 : MIN_DISPLAY_MS
    const startTime = performance.now()
    let finished = false
    let exitTimer: number | null = null
    let unmountTimer: number | null = null

    const prevOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'

    const tick = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 92) return prev
        const step = prev < 50 ? 8 : prev < 78 ? 5 : 2
        return Math.min(92, prev + step)
      })
    }, 120)

    const beginExit = () => {
      if (finished) return
      finished = true
      window.clearInterval(tick)
      setProgress(100)

      exitTimer = window.setTimeout(() => {
        setExiting(true)
        document.documentElement.style.overflow = prevOverflow
        unmountTimer = window.setTimeout(() => {
          setMounted(false)
        }, EXIT_DURATION_MS)
      }, 180)
    }

    const scheduleFinish = () => {
      const elapsed = performance.now() - startTime
      const remaining = Math.max(0, minDuration - elapsed)
      if (remaining === 0) {
        beginExit()
      } else {
        exitTimer = window.setTimeout(beginExit, remaining)
      }
    }

    const safetyTimer = window.setTimeout(beginExit, MAX_DISPLAY_MS)

    if (document.readyState === 'complete') {
      scheduleFinish()
    } else {
      window.addEventListener('load', scheduleFinish, { once: true })
    }

    return () => {
      window.clearInterval(tick)
      window.clearTimeout(safetyTimer)
      if (exitTimer !== null) window.clearTimeout(exitTimer)
      if (unmountTimer !== null) window.clearTimeout(unmountTimer)
      window.removeEventListener('load', scheduleFinish)
      document.documentElement.style.overflow = prevOverflow
    }
  }, [mounted])

  if (!mounted) return null

  const maskId = `pm-wave-mask-${uid}`
  const gradId = `pm-wave-grad-${uid}`

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`${brandName} բեռնվում է`}
      className={`fixed inset-0 z-[120] flex flex-col justify-between bg-gradient-to-br from-[#FFFFFF] via-[#F5FEF9] to-[#E6FCF1] px-5 py-6 text-[#0E9F5A] select-none transition-[opacity,scale] duration-[480ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-9 sm:py-8 ${
        exiting ? 'pointer-events-none scale-[1.015] opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle organic soft green ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -right-24 h-96 w-96 rounded-full bg-[#3BB77E]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 h-96 w-96 rounded-full bg-[#1FD37F]/10 blur-3xl"
      />

      {/* Top HUD */}
      <div className="relative z-10 flex items-center justify-between font-mono text-[10px] font-semibold tracking-[0.22em] text-[#13613D]/60 uppercase sm:text-[11px]">
        <span>[ {brandName} ]</span>
        <span className="tabular-nums">{String(progress).padStart(3, '0')}%</span>
      </div>

      {/* Centerpiece */}
      <div className="relative z-10 flex flex-1 items-center justify-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-[#3BB77E]/70"
        >
          +
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-[#3BB77E]/70"
        >
          +
        </span>

        <div className="w-full max-w-[960px] px-4 sm:px-10">
          <svg
            viewBox="0 0 1200 220"
            className="h-auto w-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="30" x2="1200" y2="190" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#2EE38F" />
                <stop offset="50%" stopColor="#1FD37F" />
                <stop offset="100%" stopColor="#0EB265" />
              </linearGradient>

              <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="220">
                <rect x="0" y="0" width="1200" height="220" fill="#000000" />
                {/* Primary rolling liquid wave */}
                <path
                  d="M0 112 Q150 38 300 112 T600 112 T900 112 T1200 112 T1500 112 T1800 112 L1800 240 L0 240 Z"
                  fill="#FFFFFF"
                >
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    from="0 4"
                    to="-600 4"
                    dur="1.55s"
                    repeatCount="indefinite"
                  />
                </path>
                {/* Secondary overlapping wave crest for fluid motion */}
                <path
                  d="M0 118 Q200 184 400 118 T800 118 T1200 118 T1600 118 T2000 118 L2000 240 L0 240 Z"
                  fill="#FFFFFF"
                  fillOpacity="0.88"
                >
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    from="-800 -6"
                    to="0 -6"
                    dur="2.1s"
                    repeatCount="indefinite"
                  />
                </path>
              </mask>
            </defs>

            {/* Clean green outline layer */}
            <text
              x="600"
              y="116"
              textAnchor="middle"
              dominantBaseline="central"
              fill="none"
              stroke="#1FD37F"
              strokeOpacity="0.48"
              strokeWidth="2.2"
              fontSize={fontSize}
              fontWeight="900"
              letterSpacing="0.06em"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              {brandName}
            </text>

            {/* Animated green liquid-wave filled text */}
            <text
              x="600"
              y="116"
              textAnchor="middle"
              dominantBaseline="central"
              fill={`url(#${gradId})`}
              mask={`url(#${maskId})`}
              fontSize={fontSize}
              fontWeight="900"
              letterSpacing="0.06em"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              {brandName}
            </text>
          </svg>
        </div>
      </div>

      {/* Bottom HUD */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <span className="font-mono text-[10px] font-semibold tracking-[0.24em] text-[#13613D]/60 uppercase sm:text-[11px]">
          ԲԵՌՆՎՈՒՄ Է...
        </span>
        <div className="h-[4px] w-24 overflow-hidden rounded-full bg-[#1FD37F]/15 sm:w-32">
          <div
            style={{ width: `${progress}%` }}
            className="h-full rounded-full bg-gradient-to-r from-[#2EE38F] via-[#1FD37F] to-[#10B468] transition-[width] duration-200 ease-out"
          />
        </div>
      </div>
    </div>
  )
}
