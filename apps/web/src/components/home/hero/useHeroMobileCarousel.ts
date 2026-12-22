import { useCallback, useEffect, useRef, useState } from 'react'
import { AUTOPLAY_INTERVAL_MS } from './types'

export function useHeroMobileCarousel(count: number, canLoop: boolean) {
  const [mobileIndex, setMobileIndex] = useState(0)
  const [isMobileTouching, setIsMobileTouching] = useState(false)

  const mobileTrackRef = useRef<HTMLDivElement>(null)
  const mobilePaddingLeftRef = useRef<number | null>(null)
  const scrollRafRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current)
      }
    }
  }, [])

  const scrollMobileTo = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(count - 1, idx))
      setMobileIndex(clamped)
      const track = mobileTrackRef.current
      const card = track?.children[clamped] as HTMLElement | undefined
      if (track && card) {
        if (mobilePaddingLeftRef.current === null) {
          mobilePaddingLeftRef.current = Number.parseFloat(
            getComputedStyle(track).paddingLeft || '0',
          )
        }
        track.scrollTo({
          left: Math.max(0, card.offsetLeft - mobilePaddingLeftRef.current),
          behavior: 'smooth',
        })
      }
    },
    [count],
  )

  const handleMobileScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null
      const track = mobileTrackRef.current
      if (!track || track.children.length === 0) return
      if (mobilePaddingLeftRef.current === null) {
        mobilePaddingLeftRef.current = Number.parseFloat(
          getComputedStyle(track).paddingLeft || '0',
        )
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
    if (!canLoop || isMobileTouching) return

    const timer = window.setInterval(() => {
      if (document.hidden) return
      if (window.innerWidth < 768) {
        scrollMobileTo((mobileIndex + 1) % count)
      }
    }, AUTOPLAY_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [canLoop, count, isMobileTouching, mobileIndex, scrollMobileTo])

  return {
    mobileIndex,
    mobileTrackRef,
    setIsMobileTouching,
    scrollMobileTo,
    handleMobileScroll,
  }
}
