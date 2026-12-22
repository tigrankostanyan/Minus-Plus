import { useCallback, useEffect, useMemo, useRef, useState, type TransitionEvent } from 'react'
import { flushSync } from 'react-dom'
import type { HeroSlide } from '~/types/shop'
import { buildExtendedSlides } from './types'

export function useHeroDesktopTrack(slides: HeroSlide[]) {
  const count = slides.length
  const canLoop = count > 1

  const [trackIndex, setTrackIndex] = useState(() => (canLoop ? 1 : 0))
  const [isAnimating, setIsAnimating] = useState(false)

  const trackRef = useRef<HTMLDivElement>(null)
  const trackIndexRef = useRef(trackIndex)
  trackIndexRef.current = trackIndex
  const prevCountRef = useRef(count)

  const extendedSlides = useMemo(() => buildExtendedSlides(slides), [slides])
  const activeIndex = canLoop ? (((trackIndex - 1) % count) + count) % count : 0

  useEffect(() => {
    if (prevCountRef.current === count) return
    prevCountRef.current = count
    const initial = count > 1 ? 1 : 0
    setIsAnimating(false)
    setTrackIndex(initial)
    trackIndexRef.current = initial
  }, [count])

  const commitTrackIndex = useCallback((next: number, animate: boolean) => {
    setIsAnimating(animate)
    setTrackIndex(next)
    trackIndexRef.current = next
  }, [])

  // Synchronously jump off clone edges and force reflow before starting the next transition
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

  const stepTrack = useCallback(
    (delta: -1 | 1) => {
      if (!canLoop) return false
      const current = normalizeCloneIfNeeded()
      const next = Math.max(0, Math.min(count + 1, current + delta))
      commitTrackIndex(next, true)
      return true
    },
    [canLoop, count, normalizeCloneIfNeeded, commitTrackIndex],
  )

  const goToTrack = useCallback(
    (targetRealIndex: number) => {
      if (!canLoop) return false
      const clamped = ((targetRealIndex % count) + count) % count
      const current = normalizeCloneIfNeeded()
      const targetTrack = clamped + 1
      if (targetTrack === current) return false
      commitTrackIndex(targetTrack, true)
      return true
    },
    [canLoop, count, normalizeCloneIfNeeded, commitTrackIndex],
  )

  const handleTrackTransitionEnd = useCallback(
    (e: TransitionEvent<HTMLDivElement>) => {
      if (e.target !== trackRef.current || e.propertyName !== 'transform') return
      if (canLoop && (trackIndexRef.current === 0 || trackIndexRef.current === count + 1)) {
        const normalized = trackIndexRef.current === 0 ? count : 1
        commitTrackIndex(normalized, false)
        return
      }
      setIsAnimating(false)
    },
    [canLoop, count, commitTrackIndex],
  )

  return {
    count,
    canLoop,
    trackIndex,
    isAnimating,
    setIsAnimating,
    trackRef,
    trackIndexRef,
    extendedSlides,
    activeIndex,
    normalizeCloneIfNeeded,
    commitTrackIndex,
    stepTrack,
    goToTrack,
    handleTrackTransitionEnd,
  }
}
