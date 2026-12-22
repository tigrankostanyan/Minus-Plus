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
import { ChevronLeft, ChevronRight } from 'lucide-react'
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

const AUTOPLAY_INTERVAL_MS = 6500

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
      if (target?.closest('input, textarea, select, button, label, [data-no-drag]')) {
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
            <Link
              key={item.id}
              to="/shop"
              search={item.category ? { category: item.category } : undefined}
              className={`group relative block aspect-[2/1] min-h-[125px] shrink-0 snap-start snap-always overflow-hidden rounded-[10px] ${
                slides.length > 1 ? 'w-[88%]' : 'w-full'
              }`}
            >
              <img
                src={optimizeImageUrl(item.image, IMAGE_WIDTHS.heroMobile)}
                alt={item.title || 'Գլխավոր սլայդ'}
                width={640}
                height={320}
                loading={idx === 0 ? 'eager' : 'lazy'}
                fetchPriority={idx === 0 ? 'high' : undefined}
                decoding="async"
                draggable={false}
                className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]"
              />
            </Link>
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
                  className={`h-2 w-2 rounded-full transition-colors duration-300 ${
                    idx === mobileIndex ? 'bg-[#10B468]' : 'bg-black/20'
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
        className={`group/hero relative hidden aspect-[2.2/1] w-full overflow-hidden rounded-[10px] select-none touch-pan-y md:block ${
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
                ? 'transform 850ms cubic-bezier(0.32, 0.72, 0, 1)'
                : 'none',
          }}
          className={`flex w-full ${isDragging || isAnimating ? 'will-change-transform' : ''}`}
        >
          {extendedSlides.map((item) => {
            const isActive = item.realIndex === activeIndex

            return (
              <Link
                key={item.key}
                to="/shop"
                search={item.slide.category ? { category: item.slide.category } : undefined}
                tabIndex={item.isClone || !isActive ? -1 : undefined}
                aria-hidden={item.isClone || !isActive || undefined}
                draggable={false}
                onClick={(e) => {
                  if (Math.abs(dragOffset) > 8) {
                    e.preventDefault()
                  }
                }}
                className="group/slide relative block aspect-[2.2/1] w-full shrink-0 overflow-hidden"
              >
                <picture>
                  <source
                    media="(min-width: 768px)"
                    srcSet={optimizeImageUrl(item.slide.image, IMAGE_WIDTHS.banner)}
                  />
                  <img
                    src={optimizeImageUrl(item.slide.image, IMAGE_WIDTHS.heroMobile)}
                    alt={item.slide.title || 'Գլխավոր սլայդ'}
                    width={1200}
                    height={480}
                    loading={!item.isClone && item.realIndex === 0 ? 'eager' : 'lazy'}
                    fetchPriority={!item.isClone && item.realIndex === 0 ? 'high' : undefined}
                    decoding="async"
                    draggable={false}
                    className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover/slide:scale-[1.02]"
                  />
                </picture>
              </Link>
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
              className="absolute left-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/60 text-[#1A2433] backdrop-blur-[2px] transition-[transform,background-color,color] duration-200 hover:scale-105 hover:bg-white active:scale-95"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              data-no-drag
              aria-label="Հաջորդ սլայդը"
              onClick={() => stepSlide(1)}
              className="absolute right-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/60 text-[#1A2433] backdrop-blur-[2px] transition-[transform,background-color,color] duration-200 hover:scale-105 hover:bg-white active:scale-95"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 flex justify-center">
              <div
                data-no-drag
                className="pointer-events-auto flex items-center gap-1.5"
              >
                {slides.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Սլայդ ${idx + 1}`}
                    aria-current={idx === activeIndex ? 'true' : undefined}
                    onClick={() => goToSlide(idx)}
                    className="flex h-5 w-5 items-center justify-center rounded-full"
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full transition-colors duration-200 ${
                        idx === activeIndex
                          ? 'bg-[#1FD37F] ring-2 ring-white/40'
                          : 'bg-white/75 hover:bg-white'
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
