import { useRef, type RefObject, type TouchEvent } from 'react'
import {
  SLIDE_GAP_PX,
  applyEdgeResistance,
  computeSettleDuration,
  resolveSwipeTargetIndex,
} from '~/utils/zoomSwipe'
import { MAX_SCALE, MIN_SCALE, SWIPE_EASING, clamp, getTouchDistance } from './constants'

interface UseZoomTouchGesturesParams {
  stageRef: RefObject<HTMLDivElement | null>
  scale: number
  offset: { x: number; y: number }
  activeIndex: number
  slideCount: number
  clampOffset: (x: number, y: number, nextScale: number) => { x: number; y: number }
  setScale: (next: number) => void
  setOffset: (next: { x: number; y: number }) => void
  setDragX: (next: number) => void
  setIsDraggingSlide: (next: boolean) => void
  setIsZoomInteracting: (next: boolean) => void
  setSettleDurationMs: (next: number) => void
  setSettleEasing: (next: string) => void
  onIndexChange: (idx: number) => void
}

export function useZoomTouchGestures({
  stageRef,
  scale,
  offset,
  activeIndex,
  slideCount,
  clampOffset,
  setScale,
  setOffset,
  setDragX,
  setIsDraggingSlide,
  setIsZoomInteracting,
  setSettleDurationMs,
  setSettleEasing,
  onIndexChange,
}: UseZoomTouchGesturesParams) {
  const gestureRef = useRef<{
    mode: 'none' | 'pending' | 'pinch' | 'pan' | 'swipe'
    startScale: number
    startDist: number
    startX: number
    startY: number
    startTime: number
    lastX: number
    lastTime: number
    velocityX: number
    currentDragX: number
    startOffsetX: number
    startOffsetY: number
    lastTapAt: number
    didMove: boolean
  }>({
    mode: 'none',
    startScale: 1,
    startDist: 0,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    currentDragX: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    lastTapAt: 0,
    didMove: false,
  })

  const resetTouchGesture = () => {
    gestureRef.current.mode = 'none'
    gestureRef.current.currentDragX = 0
  }

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const g = gestureRef.current
    if (e.touches.length === 2) {
      g.mode = 'pinch'
      g.startDist = getTouchDistance(e.touches[0], e.touches[1])
      g.startScale = scale
      g.startX = (e.touches[0].clientX + e.touches[1].clientX) / 2
      g.startY = (e.touches[0].clientY + e.touches[1].clientY) / 2
      g.startOffsetX = offset.x
      g.startOffsetY = offset.y
      g.didMove = true
      g.currentDragX = 0
      setIsDraggingSlide(false)
      setDragX(0)
      setIsZoomInteracting(true)
      return
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0]
      const now = Date.now()
      g.startX = touch.clientX
      g.startY = touch.clientY
      g.startTime = now
      g.lastX = touch.clientX
      g.lastTime = now
      g.velocityX = 0
      g.currentDragX = 0
      g.startOffsetX = offset.x
      g.startOffsetY = offset.y
      g.didMove = false

      if (scale > 1.02) {
        g.mode = 'pan'
        setIsZoomInteracting(true)
      } else {
        g.mode = 'pending'
      }
    }
  }

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const g = gestureRef.current

    if (e.touches.length === 2) {
      if (g.mode !== 'pinch') {
        g.mode = 'pinch'
        g.startDist = getTouchDistance(e.touches[0], e.touches[1])
        g.startScale = scale
        g.startX = (e.touches[0].clientX + e.touches[1].clientX) / 2
        g.startY = (e.touches[0].clientY + e.touches[1].clientY) / 2
        g.startOffsetX = offset.x
        g.startOffsetY = offset.y
        setIsZoomInteracting(true)
      }
      const dist = getTouchDistance(e.touches[0], e.touches[1])
      if (g.startDist > 0) {
        const nextScale = clamp(g.startScale * (dist / g.startDist), MIN_SCALE, MAX_SCALE)
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2
        const nextOffset = clampOffset(
          g.startOffsetX + (midX - g.startX),
          g.startOffsetY + (midY - g.startY),
          nextScale,
        )
        setScale(nextScale)
        setOffset(nextOffset)
        g.didMove = true
      }
      return
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0]
      const dx = touch.clientX - g.startX
      const dy = touch.clientY - g.startY
      const now = Date.now()
      const dt = now - g.lastTime

      if (dt > 0) {
        const instantVx = (touch.clientX - g.lastX) / dt
        g.velocityX =
          g.lastTime === g.startTime ? instantVx : 0.65 * instantVx + 0.35 * g.velocityX
        g.lastX = touch.clientX
        g.lastTime = now
      }

      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        g.didMove = true
      }

      if (g.mode === 'pending' && Math.hypot(dx, dy) > 4) {
        if (slideCount > 1 && Math.abs(dx) >= Math.abs(dy) * 0.75) {
          g.mode = 'swipe'
          setIsDraggingSlide(true)
        } else {
          g.mode = 'none'
        }
      }

      if (g.mode === 'pan') {
        setOffset(clampOffset(g.startOffsetX + dx, g.startOffsetY + dy, scale))
      } else if (g.mode === 'swipe' && slideCount > 1) {
        const stageWidth = stageRef.current?.clientWidth || 360
        const resisted = applyEdgeResistance(dx, activeIndex, slideCount, stageWidth)
        g.currentDragX = resisted
        setDragX(resisted)
      }
    }
  }

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const g = gestureRef.current

    // Keep panning smoothly when lifting one finger during a zoomed pinch
    if (e.touches.length === 1) {
      const touch = e.touches[0]
      g.mode = scale > 1.02 ? 'pan' : 'none'
      g.startX = touch.clientX
      g.startY = touch.clientY
      g.startOffsetX = offset.x
      g.startOffsetY = offset.y
      return
    }

    setIsZoomInteracting(false)

    if (g.mode === 'swipe' && slideCount > 1) {
      const stageWidth = stageRef.current?.clientWidth || 360
      const finalDx = g.currentDragX
      const vx = Date.now() - g.lastTime < 90 ? g.velocityX : 0
      const targetIdx = resolveSwipeTargetIndex({
        dx: finalDx,
        velocityX: vx,
        activeIndex,
        slideCount,
        stageWidth,
      })
      const remaining =
        targetIdx !== activeIndex
          ? Math.max(0, stageWidth + SLIDE_GAP_PX - Math.abs(finalDx))
          : Math.abs(finalDx)

      setSettleDurationMs(computeSettleDuration(remaining, vx))
      setSettleEasing(SWIPE_EASING)
      setIsDraggingSlide(false)
      setDragX(0)
      g.currentDragX = 0

      if (targetIdx !== activeIndex) {
        onIndexChange(targetIdx)
      }
    }

    if (scale < 1.05) {
      setScale(1)
      setOffset({ x: 0, y: 0 })
    }

    if (!g.didMove && e.changedTouches.length === 1) {
      const now = Date.now()
      if (now - g.lastTapAt < 280) {
        g.lastTapAt = 0
        if (scale > 1.05) {
          setScale(1)
          setOffset({ x: 0, y: 0 })
        } else {
          const touch = e.changedTouches[0]
          const nextScale = 2.2
          if (stageRef.current) {
            const rect = stageRef.current.getBoundingClientRect()
            const relX = touch.clientX - (rect.left + rect.width / 2)
            const relY = touch.clientY - (rect.top + rect.height / 2)
            setOffset(
              clampOffset(-relX * (nextScale - 1), -relY * (nextScale - 1), nextScale),
            )
          }
          setScale(nextScale)
        }
      } else {
        g.lastTapAt = now
      }
    }

    g.mode = 'none'
  }

  return {
    resetTouchGesture,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  }
}
