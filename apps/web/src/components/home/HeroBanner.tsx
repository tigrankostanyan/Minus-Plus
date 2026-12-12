import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type TransitionEvent,
} from 'react'
import { flushSync } from 'react-dom'
import { Link } from '@tanstack/react-router'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import type { HeroSlide } from '~/types/shop'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

interface HeroBannerProps {
  slides: HeroSlide[]
}

interface ExtendedHeroSlide {
  slide: HeroSlide
  key: string
  realIndex: number
  isClone: boolean
}

function resolveSlideBaseColor(bgColor: string) {
  const normalized = bgColor.trim().toUpperCase()
  if (normalized === '#EAE4DC') {
    return '#FBEBD1'
  }
  return bgColor || '#FBEBD1'
}

function getSlideSurfaceStyle(bgColor: string) {
  const base = resolveSlideBaseColor(bgColor)
  return {
    backgroundColor: base,
    backgroundImage: `linear-gradient(118deg, color-mix(in srgb, ${base} 92%, #FFE9C2) 0%, color-mix(in srgb, ${base} 48%, #FFFDF8) 46%, color-mix(in srgb, ${base} 88%, #FFF8EC) 100%)`,
  }
}

function getSlideBadgeStyle(bgColor: string) {
  const base = resolveSlideBaseColor(bgColor)
  return {
    backgroundColor: `color-mix(in srgb, ${base} 72%, #C99D4A)`,
    color: '#3B361E',
  }
}

function getSlideArcColor(bgColor: string) {
  const base = resolveSlideBaseColor(bgColor)
  return `color-mix(in srgb, ${base} 84%, #E8BC72)`
}

const AUTOPLAY_INTERVAL_MS = 4500

export const HeroBanner = memo(function HeroBanner({ slides }: HeroBannerProps) {
  const count = slides.length
  const canLoop = count > 1

  const [trackIndex, setTrackIndex] = useState(() => (canLoop ? 1 : 0))
  const [dragOffset, setDragOffset] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [isAnimating, setIsAnimating] = useState(false)
  const [isMobileTouching, setIsMobileTouching] = useState(false)

  const [mobileIndex, setMobileIndex] = useState(0)
  const mobileTrackRef = useRef<HTMLDivElement>(null)
  const mobilePaddingLeftRef = useRef<number | null>(null)
  const scrollRafRef = useRef<number | null>(null)

  const viewportRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const trackIndexRef = useRef(trackIndex)
  trackIndexRef.current = trackIndex

  const prevCountRef = useRef(count)
  const wheelAccumRef = useRef(0)
  const wheelLastTimeRef = useRef(0)
  const wheelLockUntilRef = useRef(0)

  const dragRef = useRef<{
    active: boolean
    pointerId: number | null
    startX: number
    startY: number
    lastX: number
    lastTime: number
    velocityX: number
    currentDx: number
    axis: 'x' | 'y' | null
    rafId: number | null
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    currentDx: 0,
    axis: null,
    rafId: null,
  })

  const extendedSlides = useMemo<ExtendedHeroSlide[]>(() => {
    if (count === 0) return []
    if (!canLoop) {
      return [{ slide: slides[0], key: slides[0].id, realIndex: 0, isClone: false }]
    }
    return [
      {
        slide: slides[count - 1],
        key: `clone-prev-${slides[count - 1].id}`,
        realIndex: count - 1,
        isClone: true,
      },
      ...slides.map((slide, idx) => ({
        slide,
        key: slide.id,
        realIndex: idx,
        isClone: false,
      })),
      {
        slide: slides[0],
        key: `clone-next-${slides[0].id}`,
        realIndex: 0,
        isClone: true,
      },
    ]
  }, [slides, count, canLoop])

  const activeIndex = canLoop ? (((trackIndex - 1) % count) + count) % count : 0

  useEffect(() => {
    if (prevCountRef.current === count) return
    prevCountRef.current = count
    const initial = count > 1 ? 1 : 0
    setIsAnimating(false)
    setIsDragging(false)
    setDragOffset(0)
    setTrackIndex(initial)
    trackIndexRef.current = initial
  }, [count])

  useEffect(() => {
    return () => {
      if (dragRef.current.rafId !== null) {
        cancelAnimationFrame(dragRef.current.rafId)
      }
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current)
      }
    }
  }, [])

  const normalizeCloneIfNeeded = useCallback(() => {
    if (!canLoop) return trackIndexRef.current
    const current = trackIndexRef.current
    if (current === 0 || current === count + 1) {
      const normalized = current === 0 ? count : 1
      flushSync(() => {
        setIsAnimating(false)
        setTrackIndex(normalized)
        trackIndexRef.current = normalized
      })
      void trackRef.current?.offsetWidth
      return normalized
    }
    return current
  }, [canLoop, count])

  const stepSlide = useCallback(
    (delta: -1 | 1) => {
      if (!canLoop) return
      const current = normalizeCloneIfNeeded()
      const next = Math.max(0, Math.min(count + 1, current + delta))
      setDragOffset(0)
      setIsDragging(false)
      setIsAnimating(true)
      setTrackIndex(next)
      trackIndexRef.current = next
    },
    [canLoop, count, normalizeCloneIfNeeded],
  )

  const goToSlide = useCallback(
    (targetRealIndex: number) => {
      if (!canLoop) return
      const clamped = ((targetRealIndex % count) + count) % count
      const current = normalizeCloneIfNeeded()
      const targetTrack = clamped + 1
      if (targetTrack === current) return
      setDragOffset(0)
      setIsDragging(false)
      setIsAnimating(true)
      setTrackIndex(targetTrack)
      trackIndexRef.current = targetTrack
    },
    [canLoop, count, normalizeCloneIfNeeded],
  )

  const handleTrackTransitionEnd = useCallback(
    (e: TransitionEvent<HTMLDivElement>) => {
      if (e.target !== trackRef.current || e.propertyName !== 'transform') return
      if (canLoop && (trackIndexRef.current === 0 || trackIndexRef.current === count + 1)) {
        const normalized = trackIndexRef.current === 0 ? count : 1
        setIsAnimating(false)
        setTrackIndex(normalized)
        trackIndexRef.current = normalized
        return
      }
      setIsAnimating(false)
    },
    [canLoop, count],
  )

  useEffect(() => {
    if (!canLoop || isDragging) return
    if (trackIndex !== 0 && trackIndex !== count + 1) return
    const timer = window.setTimeout(() => {
      const normalized = trackIndexRef.current === 0 ? count : 1
      setIsAnimating(false)
      setTrackIndex(normalized)
      trackIndexRef.current = normalized
    }, 620)
    return () => window.clearTimeout(timer)
  }, [canLoop, count, isDragging, trackIndex])

  useEffect(() => {
    const el = viewportRef.current
    if (!el || !canLoop) return

    const handleWheel = (e: WheelEvent) => {
      if (dragRef.current.active) return
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.25 || Math.abs(e.deltaX) <= 10) {
        return
      }
      e.preventDefault()

      const now = performance.now()
      if (now < wheelLockUntilRef.current) return

      if (now - wheelLastTimeRef.current > 140) {
        wheelAccumRef.current = 0
      }
      wheelAccumRef.current += e.deltaX
      wheelLastTimeRef.current = now

      if (Math.abs(wheelAccumRef.current) >= 28) {
        const dir: -1 | 1 = wheelAccumRef.current > 0 ? 1 : -1
        wheelAccumRef.current = 0
        wheelLockUntilRef.current = now + 520
        stepSlide(dir)
      }
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [canLoop, stepSlide])

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (!canLoop) return
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, button, a, label, [data-no-drag]')) {
        return
      }

      if (dragRef.current.rafId !== null) {
        cancelAnimationFrame(dragRef.current.rafId)
      }

      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastTime: performance.now(),
        velocityX: 0,
        currentDx: 0,
        axis: null,
        rafId: null,
      }
    },
    [canLoop],
  )

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const state = dragRef.current
      if (!state.active || e.pointerId !== state.pointerId) return

      const dx = e.clientX - state.startX
      const dy = e.clientY - state.startY

      if (state.axis === null) {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return
        if (Math.abs(dy) > Math.abs(dx)) {
          state.axis = 'y'
          state.active = false
          return
        }
        state.axis = 'x'
        normalizeCloneIfNeeded()
        try {
          viewportRef.current?.setPointerCapture(e.pointerId)
        } catch {
          // Ignore pointer capture errors on synthetic/unsupported pointers
        }
        setIsDragging(true)
        setIsAnimating(false)
      }

      if (state.axis === 'x') {
        const now = performance.now()
        const dt = Math.max(1, now - state.lastTime)
        const instV = (e.clientX - state.lastX) / dt
        state.velocityX = state.velocityX * 0.35 + instV * 0.65
        state.lastX = e.clientX
        state.lastTime = now

        const maxDrag = Math.max(120, (viewportRef.current?.clientWidth || 800) * 0.92)
        state.currentDx = Math.max(-maxDrag, Math.min(maxDrag, dx))

        if (state.rafId === null) {
          state.rafId = requestAnimationFrame(() => {
            dragRef.current.rafId = null
            setDragOffset(dragRef.current.currentDx)
          })
        }
      }
    },
    [normalizeCloneIfNeeded],
  )

  const finishPointerDrag = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const state = dragRef.current
      if (!state.active || (state.pointerId !== null && e.pointerId !== state.pointerId)) {
        return
      }

      if (state.rafId !== null) {
        cancelAnimationFrame(state.rafId)
        state.rafId = null
      }

      try {
        if (viewportRef.current?.hasPointerCapture(e.pointerId)) {
          viewportRef.current.releasePointerCapture(e.pointerId)
        }
      } catch {
        // Ignore release errors
      }

      const wasHorizontal = state.axis === 'x'
      const { currentDx, velocityX } = state
      state.active = false
      state.pointerId = null
      state.axis = null

      if (!wasHorizontal) return

      const width = viewportRef.current?.clientWidth || 800
      const distThreshold = Math.min(110, width * 0.14)
      let delta: -1 | 0 | 1 = 0
      if (currentDx < -distThreshold || (velocityX < -0.3 && currentDx < -24)) {
        delta = 1
      } else if (currentDx > distThreshold || (velocityX > 0.3 && currentDx > 24)) {
        delta = -1
      }

      const target = Math.max(0, Math.min(count + 1, trackIndexRef.current + delta))
      setIsDragging(false)
      setDragOffset(0)
      setIsAnimating(true)
      setTrackIndex(target)
      trackIndexRef.current = target
    },
    [count],
  )

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (!canLoop) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select')) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        stepSlide(-1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        stepSlide(1)
      }
    },
    [canLoop, stepSlide],
  )

  const scrollMobileTo = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(slides.length - 1, idx))
      setMobileIndex(clamped)
      const track = mobileTrackRef.current
      const card = track?.children[clamped] as HTMLElement | undefined
      if (track && card) {
        if (mobilePaddingLeftRef.current === null) {
          mobilePaddingLeftRef.current = Number.parseFloat(getComputedStyle(track).paddingLeft || '0')
        }
        track.scrollTo({
          left: Math.max(0, card.offsetLeft - mobilePaddingLeftRef.current),
          behavior: 'smooth',
        })
      }
    },
    [slides.length],
  )

  const handleMobileScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null
      const track = mobileTrackRef.current
      if (!track || track.children.length === 0) return
      if (mobilePaddingLeftRef.current === null) {
        mobilePaddingLeftRef.current = Number.parseFloat(getComputedStyle(track).paddingLeft || '0')
      }
      const targetX = track.scrollLeft + mobilePaddingLeftRef.current
      let closest = 0
      let minDist = Infinity
      for (let i = 0; i < track.children.length; i += 1) {
        const child = track.children[i] as HTMLElement
        const dist = Math.abs(child.offsetLeft - targetX)
        if (dist < minDist) {
          minDist = dist
          closest = i
        }
      }
      setMobileIndex((prev) => (prev === closest ? prev : closest))
    })
  }, [])

  useEffect(() => {
    if (!canLoop || isDragging) return

    const timer = window.setInterval(() => {
      if (document.hidden) return
      if (window.innerWidth >= 768) {
        stepSlide(1)
      }
    }, AUTOPLAY_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [canLoop, isDragging, trackIndex, stepSlide])

  useEffect(() => {
    if (!canLoop || isMobileTouching) return

    const timer = window.setInterval(() => {
      if (document.hidden) return
      if (window.innerWidth < 768) {
        scrollMobileTo((mobileIndex + 1) % count)
      }
    }, AUTOPLAY_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [canLoop, count, isMobileTouching, mobileIndex, scrollMobileTo])

  if (count === 0) return null

  const trackTransform =
    dragOffset === 0
      ? `translate3d(${-trackIndex * 100}%, 0, 0)`
      : `translate3d(calc(${-trackIndex * 100}% + ${dragOffset}px), 0, 0)`

  return (
    <>
      <h1 className="sr-only">{slides[0].title}</h1>
      <section aria-label="Գլխավոր առաջարկներ" className="md:hidden">
        <div
          ref={mobileTrackRef}
          onScroll={slides.length > 1 ? handleMobileScroll : undefined}
          onTouchStart={slides.length > 1 ? () => setIsMobileTouching(true) : undefined}
          onTouchEnd={slides.length > 1 ? () => setIsMobileTouching(false) : undefined}
          onTouchCancel={slides.length > 1 ? () => setIsMobileTouching(false) : undefined}
          style={slides.length > 1 ? { WebkitOverflowScrolling: 'touch' } : undefined}
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-1"
        >
          {slides.map((item, idx) => (
            <div
              key={item.id}
              style={getSlideSurfaceStyle(item.bgColor)}
              className={`relative flex min-h-[204px] shrink-0 snap-start snap-always items-stretch justify-between gap-3 overflow-hidden rounded-[26px] border border-black/[0.04] p-4 shadow-[0_14px_32px_-18px_rgba(20,58,39,0.28)] ${
                slides.length > 1 ? 'w-[88%]' : 'w-full'
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 420 220"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <circle cx="340" cy="145" r="145" fill={getSlideArcColor(item.bgColor)} fillOpacity="0.65" />
                <ellipse cx="140" cy="70" rx="140" ry="110" fill="#FFFFFF" fillOpacity="0.34" />
              </svg>
              <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <span
                    style={getSlideBadgeStyle(item.bgColor)}
                    className="inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide"
                  >
                    {item.badge}
                  </span>
                  <h2 className="mt-2 line-clamp-2 text-[18px] font-extrabold leading-[1.15] tracking-[-0.015em] text-[#0B7A45] min-[380px]:text-[20px]">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-snug text-[#42524A]">
                    {item.subtitle}
                  </p>
                </div>

                <Link
                  to="/shop"
                  className="btn-primary mt-3 w-fit gap-1.5 px-4 py-2 text-[11.5px] font-bold"
                >
                  <span>Գնել հիմա</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </Link>
              </div>

              <div className="relative z-10 w-[39%] max-w-[144px] shrink-0 self-center">
                <div className="aspect-square w-full overflow-hidden rounded-[18px] border-[3px] border-white/95 bg-white shadow-[0_14px_26px_-12px_rgba(20,42,30,0.3)] ring-1 ring-black/[0.04]">
                  <img
                    src={optimizeImageUrl(item.image, IMAGE_WIDTHS.banner)}
                    alt={item.title}
                    width={320}
                    height={320}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    fetchPriority={idx === 0 ? 'high' : undefined}
                    decoding="async"
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {slides.length > 1 && (
          <div className="mt-2.5 flex items-center justify-center gap-1.5">
            {slides.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Սլայդ ${idx + 1}`}
                onClick={() => scrollMobileTo(idx)}
                className="flex h-6 min-w-5 items-center justify-center"
              >
                <span
                  className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                    idx === mobileIndex ? 'w-6 bg-[#1FD37F]' : 'w-1.5 bg-[#0E7C48]/20'
                  }`}
                />
              </button>
            ))}
          </div>
        )}
      </section>

      <section
        ref={viewportRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="Գլխավոր առաջարկներ"
        tabIndex={canLoop ? 0 : undefined}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onLostPointerCapture={finishPointerDrag}
        className={`group/hero relative hidden overflow-hidden rounded-[28px] border border-black/[0.04] shadow-[0_18px_42px_-26px_rgba(20,58,39,0.22)] select-none touch-pan-y md:block ${
          canLoop ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
      >
        <div
          ref={trackRef}
          onTransitionEnd={handleTrackTransitionEnd}
          style={{
            transform: trackTransform,
            transition:
              isAnimating && !isDragging
                ? 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'none',
          }}
          className={`flex w-full ${isDragging || isAnimating ? 'will-change-transform' : ''}`}
        >
          {extendedSlides.map((item) => {
            const isActive = item.realIndex === activeIndex

            return (
              <div
                key={item.key}
                aria-hidden={item.isClone || !isActive || undefined}
                style={getSlideSurfaceStyle(item.slide.bgColor)}
                className="relative w-full shrink-0 overflow-hidden px-14 py-10 pb-14 lg:px-16 lg:py-12 lg:pb-16 xl:px-20 xl:py-14 xl:pb-16"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 1200 440"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <ellipse cx="420" cy="175" rx="340" ry="260" fill="#FFFFFF" fillOpacity="0.38" />
                  <circle cx="885" cy="310" r="355" fill={getSlideArcColor(item.slide.bgColor)} fillOpacity="0.62" />
                  <circle cx="1090" cy="85" r="220" fill="#FFFFFF" fillOpacity="0.24" />
                </svg>

                <div className="relative z-10 grid items-center gap-8 md:grid-cols-12 lg:gap-10">
                  <div className="md:col-span-7">
                    <span
                      style={getSlideBadgeStyle(item.slide.bgColor)}
                      className="inline-block rounded-full px-4 py-1.5 text-xs font-bold tracking-[0.01em]"
                    >
                      {item.slide.badge}
                    </span>
                    <h2 className="mt-4 text-[32px] font-extrabold leading-[1.12] tracking-[-0.02em] text-[#0B7A45] lg:text-[40px] xl:text-[46px]">
                      {item.slide.title}
                    </h2>
                    <p className="mt-3.5 max-w-[440px] text-sm leading-[1.6] text-[#46534C] lg:text-[15px]">
                      {item.slide.subtitle}
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-3 xl:mt-8" data-no-drag>
                      <Link
                        to="/shop"
                        tabIndex={item.isClone || !isActive ? -1 : undefined}
                        className="btn-primary group/cta gap-2.5 px-7 py-3 text-sm font-bold xl:px-8 xl:py-3.5 xl:text-[15px]"
                      >
                        <span>Գնել հիմա</span>
                        <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="md:col-span-5 md:flex md:justify-end">
                    <div
                      className={`w-full max-w-[420px] overflow-hidden rounded-[22px] border-[6px] border-white/95 bg-white shadow-[0_24px_48px_-20px_rgba(20,42,30,0.28)] ring-1 ring-black/[0.04] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isActive ? 'scale-100' : 'scale-[0.96]'
                      }`}
                    >
                      <img
                        src={optimizeImageUrl(item.slide.image, IMAGE_WIDTHS.banner)}
                        alt={item.slide.title}
                        width={600}
                        height={360}
                        loading={!item.isClone && item.realIndex === 0 ? 'eager' : 'lazy'}
                        fetchPriority={!item.isClone && item.realIndex === 0 ? 'high' : undefined}
                        decoding="async"
                        draggable={false}
                        className="h-[250px] w-full object-cover lg:h-[276px] xl:h-[296px]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {canLoop && (
          <>
            <button
              type="button"
              data-no-drag
              aria-label="Նախորդ սլայդը"
              onClick={() => stepSlide(-1)}
              className="absolute left-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#253D4E] opacity-85 shadow-[0_6px_18px_-4px_rgba(16,42,30,0.16)] ring-1 ring-black/[0.05] transition-[transform,opacity,background-color,color] duration-200 hover:scale-105 hover:bg-[#1FD37F] hover:text-white active:scale-95 focus-visible:opacity-100 group-hover/hero:opacity-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              data-no-drag
              aria-label="Հաջորդ սլայդը"
              onClick={() => stepSlide(1)}
              className="absolute right-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#253D4E] opacity-85 shadow-[0_6px_18px_-4px_rgba(16,42,30,0.16)] ring-1 ring-black/[0.05] transition-[transform,opacity,background-color,color] duration-200 hover:scale-105 hover:bg-[#1FD37F] hover:text-white active:scale-95 focus-visible:opacity-100 group-hover/hero:opacity-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center">
              <div
                data-no-drag
                className="pointer-events-auto flex items-center gap-1"
              >
                {slides.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Սլայդ ${idx + 1}`}
                    aria-current={idx === activeIndex ? 'true' : undefined}
                    onClick={() => goToSlide(idx)}
                    className="flex h-6 min-w-6 items-center justify-center rounded-full"
                  >
                    <span
                      className={`h-2 rounded-full transition-[width,background-color] duration-300 ease-out ${
                        idx === activeIndex
                          ? 'w-7 bg-[#1FD37F]'
                          : 'w-2 bg-[#0E7C48]/20 hover:bg-[#1FD37F]/55'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </>
  )
})
