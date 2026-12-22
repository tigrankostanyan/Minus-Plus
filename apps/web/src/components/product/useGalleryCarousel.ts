import { useCallback, useEffect, useRef, useState } from 'react'

export function useGalleryCarousel(slideCount: number) {
  const [activeIndex, setActiveIndex] = useState(0)
  const trackRef = useRef<HTMLDivElement>(null)
  const scrollRafRef = useRef<number | null>(null)
  const programmaticTargetRef = useRef<number | null>(null)
  const programmaticTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current)
      if (programmaticTimerRef.current !== null) window.clearTimeout(programmaticTimerRef.current)
    }
  }, [])

  const clearProgrammaticLock = useCallback(() => {
    programmaticTargetRef.current = null
    if (programmaticTimerRef.current !== null) {
      window.clearTimeout(programmaticTimerRef.current)
      programmaticTimerRef.current = null
    }
  }, [])

  const goTo = useCallback(
    (next: number, options?: { instant?: boolean }) => {
      const target = (next + slideCount) % slideCount
      setActiveIndex(target)
      const el = trackRef.current
      if (el && el.clientWidth > 0) {
        if (programmaticTimerRef.current !== null) {
          window.clearTimeout(programmaticTimerRef.current)
          programmaticTimerRef.current = null
        }
        programmaticTargetRef.current = target
        if (options?.instant) {
          el.scrollLeft = target * el.clientWidth
          requestAnimationFrame(() => {
            if (programmaticTargetRef.current === target) {
              programmaticTargetRef.current = null
            }
          })
        } else {
          el.scrollTo({ left: target * el.clientWidth, behavior: 'smooth' })
          programmaticTimerRef.current = window.setTimeout(() => {
            programmaticTargetRef.current = null
            programmaticTimerRef.current = null
          }, 500)
        }
      }
    },
    [slideCount],
  )

  const handleModalIndexChange = useCallback(
    (idx: number) => goTo(idx, { instant: true }),
    [goTo],
  )

  const handleScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null
      const el = trackRef.current
      if (!el || el.clientWidth <= 0) return

      if (programmaticTargetRef.current !== null) {
        const expectedLeft = programmaticTargetRef.current * el.clientWidth
        if (Math.abs(el.scrollLeft - expectedLeft) <= 2) {
          clearProgrammaticLock()
        } else {
          return
        }
      }

      const next = Math.max(
        0,
        Math.min(slideCount - 1, Math.round(el.scrollLeft / el.clientWidth)),
      )
      setActiveIndex((prev) => (prev === next ? prev : next))
    })
  }, [clearProgrammaticLock, slideCount])

  return {
    activeIndex,
    trackRef,
    clearProgrammaticLock,
    goTo,
    handleModalIndexChange,
    handleScroll,
  }
}
