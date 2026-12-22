import { useEffect, useRef, type MouseEvent, type RefObject } from 'react'
import {
  SLIDE_GAP_PX,
  applyEdgeResistance,
  computeSettleDuration,
  resolveSwipeTargetIndex,
} from '~/utils/zoomSwipe'
import { SWIPE_EASING } from './constants'

interface UseZoomMouseDragParams {
  stageRef: RefObject<HTMLDivElement | null>
  scale: number
  activeIndex: number
  slideCount: number
  setDragX: (next: number) => void
  setIsDraggingSlide: (next: boolean) => void
  setSettleDurationMs: (next: number) => void
  setSettleEasing: (next: string) => void
  onIndexChange: (idx: number) => void
}

export function useZoomMouseDrag({
  stageRef,
  scale,
  activeIndex,
  slideCount,
  setDragX,
  setIsDraggingSlide,
  setSettleDurationMs,
  setSettleEasing,
  onIndexChange,
}: UseZoomMouseDragParams) {
  const mouseCleanupRef = useRef<(() => void) | null>(null)
  const didMouseDragRef = useRef(false)

  const cleanupMouseDrag = () => {
    mouseCleanupRef.current?.()
    mouseCleanupRef.current = null
  }

  useEffect(() => {
    return () => {
      cleanupMouseDrag()
    }
  }, [])

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || scale > 1.02 || slideCount <= 1) return

    mouseCleanupRef.current?.()
    didMouseDragRef.current = false

    const startX = e.clientX
    const startTime = Date.now()
    let lastX = startX
    let lastTime = startTime
    let velocityX = 0
    let currentDragX = 0
    let dragging = false

    const onMouseMove = (moveEvt: globalThis.MouseEvent) => {
      const dx = moveEvt.clientX - startX
      const now = Date.now()
      const dt = now - lastTime

      if (dt > 0) {
        const instantVx = (moveEvt.clientX - lastX) / dt
        velocityX = lastTime === startTime ? instantVx : 0.65 * instantVx + 0.35 * velocityX
        lastX = moveEvt.clientX
        lastTime = now
      }

      if (!dragging && Math.abs(dx) > 6) {
        dragging = true
        didMouseDragRef.current = true
        setIsDraggingSlide(true)
      }

      if (dragging) {
        const stageWidth = stageRef.current?.clientWidth || 640
        currentDragX = applyEdgeResistance(dx, activeIndex, slideCount, stageWidth)
        setDragX(currentDragX)
      }
    }

    const cleanup = () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      mouseCleanupRef.current = null
    }

    const onMouseUp = () => {
      cleanup()
      if (!dragging) return

      const stageWidth = stageRef.current?.clientWidth || 640
      const vx = Date.now() - lastTime < 90 ? velocityX : 0
      const targetIdx = resolveSwipeTargetIndex({
        dx: currentDragX,
        velocityX: vx,
        activeIndex,
        slideCount,
        stageWidth,
      })
      const remaining =
        targetIdx !== activeIndex
          ? Math.max(0, stageWidth + SLIDE_GAP_PX - Math.abs(currentDragX))
          : Math.abs(currentDragX)

      setSettleDurationMs(computeSettleDuration(remaining, vx))
      setSettleEasing(SWIPE_EASING)
      setIsDraggingSlide(false)
      setDragX(0)

      if (targetIdx !== activeIndex) {
        onIndexChange(targetIdx)
      }
    }

    mouseCleanupRef.current = cleanup
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  return {
    didMouseDragRef,
    cleanupMouseDrag,
    handleMouseDown,
  }
}
