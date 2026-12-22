import { useCallback, useEffect, useRef, type KeyboardEvent, type MutableRefObject } from 'react'
import { AUTOPLAY_INTERVAL_MS } from './types'
import { useHeroPointerDrag } from './useHeroPointerDrag'

interface UseHeroDesktopControlsParams {
  canLoop: boolean
  count: number
  trackIndex: number
  trackIndexRef: MutableRefObject<number>
  normalizeCloneIfNeeded: () => number
  setIsAnimating: (animating: boolean) => void
  commitTrackIndex: (next: number, animate: boolean) => void
  stepTrack: (delta: -1 | 1) => boolean
  goToTrack: (targetRealIndex: number) => boolean
}

export function useHeroDesktopControls({
  canLoop,
  count,
  trackIndex,
  trackIndexRef,
  normalizeCloneIfNeeded,
  setIsAnimating,
  commitTrackIndex,
  stepTrack,
  goToTrack,
}: UseHeroDesktopControlsParams) {
  const viewportRef = useRef<HTMLElement>(null)
  const wheelAccumRef = useRef(0)
  const wheelLastTimeRef = useRef(0)
  const wheelLockUntilRef = useRef(0)

  const {
    dragOffset,
    isDragging,
    dragRef,
    resetDrag,
    handlePointerDown,
    handlePointerMove,
    finishPointerDrag,
  } = useHeroPointerDrag({
    canLoop,
    count,
    viewportRef,
    trackIndexRef,
    normalizeCloneIfNeeded,
    setIsAnimating,
    commitTrackIndex,
  })

  const stepSlide = useCallback(
    (delta: -1 | 1) => {
      if (!stepTrack(delta)) return
      resetDrag()
    },
    [stepTrack, resetDrag],
  )

  const goToSlide = useCallback(
    (targetRealIndex: number) => {
      if (!goToTrack(targetRealIndex)) return
      resetDrag()
    },
    [goToTrack, resetDrag],
  )

  // Fallback normalization if transitionend is skipped by reduced motion or tab throttling
  useEffect(() => {
    if (!canLoop || isDragging) return
    if (trackIndex !== 0 && trackIndex !== count + 1) return
    const timer = window.setTimeout(() => {
      const normalized = trackIndexRef.current === 0 ? count : 1
      commitTrackIndex(normalized, false)
    }, 620)
    return () => window.clearTimeout(timer)
  }, [canLoop, count, isDragging, trackIndex, trackIndexRef, commitTrackIndex])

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
  }, [canLoop, dragRef, stepSlide])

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

  return {
    viewportRef,
    dragOffset,
    isDragging,
    stepSlide,
    goToSlide,
    handlePointerDown,
    handlePointerMove,
    finishPointerDrag,
    handleKeyDown,
  }
}
