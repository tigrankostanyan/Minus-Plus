import { useEffect, useRef, useState } from 'react'
import { CLICK_EASING, DEFAULT_SETTLE_MS, DESKTOP_ZOOM_STEPS, clamp } from './constants'
import { useZoomMouseDrag } from './useZoomMouseDrag'
import { useZoomTouchGestures } from './useZoomTouchGestures'

interface UseZoomControllerParams {
  open: boolean
  slideCount: number
  activeIndex: number
  onIndexChange: (idx: number) => void
}

export function useZoomController({
  open,
  slideCount,
  activeIndex,
  onIndexChange,
}: UseZoomControllerParams) {
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragX, setDragX] = useState(0)
  const [isDraggingSlide, setIsDraggingSlide] = useState(false)
  const [isZoomInteracting, setIsZoomInteracting] = useState(false)
  const [settleDurationMs, setSettleDurationMs] = useState(DEFAULT_SETTLE_MS)
  const [settleEasing, setSettleEasing] = useState(CLICK_EASING)
  const [trackTransitionReady, setTrackTransitionReady] = useState(false)

  const stageRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  const clampOffset = (x: number, y: number, nextScale: number) => {
    if (nextScale <= 1 || !stageRef.current) return { x: 0, y: 0 }
    const rect = stageRef.current.getBoundingClientRect()
    const maxX = ((nextScale - 1) * rect.width) / 2
    const maxY = ((nextScale - 1) * rect.height) / 2
    return {
      x: clamp(x, -maxX, maxX),
      y: clamp(y, -maxY, maxY),
    }
  }

  const touch = useZoomTouchGestures({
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
  })

  const mouse = useZoomMouseDrag({
    stageRef,
    scale,
    activeIndex,
    slideCount,
    setDragX,
    setIsDraggingSlide,
    setSettleDurationMs,
    setSettleEasing,
    onIndexChange,
  })

  // Enable slide transition only after initial mount so opening directly on slide N skips animating from 0
  useEffect(() => {
    if (!open) {
      setTrackTransitionReady(false)
      setDragX(0)
      setIsDraggingSlide(false)
      touch.resetTouchGesture()
      mouse.cleanupMouseDrag()
      return
    }

    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setTrackTransitionReady(true)
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [open])

  useEffect(() => {
    setScale(1)
    setOffset({ x: 0, y: 0 })
    setIsZoomInteracting(false)
    if (imgRef.current) {
      imgRef.current.style.transformOrigin = '50% 50%'
    }
  }, [activeIndex, open])

  const selectSlide = (idx: number) => {
    setSettleDurationMs(DEFAULT_SETTLE_MS)
    setSettleEasing(CLICK_EASING)
    onIndexChange(idx)
  }

  const goPrev = () => {
    if (slideCount <= 1) return
    selectSlide((activeIndex - 1 + slideCount) % slideCount)
  }

  const goNext = () => {
    if (slideCount <= 1) return
    selectSlide((activeIndex + 1) % slideCount)
  }

  const handleDesktopZoomStep = (dir: 1 | -1) => {
    const currentIdx = DESKTOP_ZOOM_STEPS.findIndex((s) => s >= scale - 0.05)
    const idx = currentIdx === -1 ? 0 : currentIdx
    const nextIdx = clamp(idx + dir, 0, DESKTOP_ZOOM_STEPS.length - 1)
    const nextScale = DESKTOP_ZOOM_STEPS[nextIdx]
    setScale(nextScale)
    if (nextScale <= 1) {
      setOffset({ x: 0, y: 0 })
    } else {
      setOffset((prev) => clampOffset(prev.x, prev.y, nextScale))
    }
  }

  const cycleDesktopZoom = () => {
    const currentIdx = DESKTOP_ZOOM_STEPS.findIndex((s) => Math.abs(s - scale) < 0.1)
    const nextIdx = (currentIdx + 1) % DESKTOP_ZOOM_STEPS.length
    const nextScale = DESKTOP_ZOOM_STEPS[nextIdx]
    setScale(nextScale)
    if (nextScale <= 1) {
      setOffset({ x: 0, y: 0 })
    }
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (slideCount <= 1) return
    if (e.key === 'ArrowRight') goNext()
    if (e.key === 'ArrowLeft') goPrev()
  }

  return {
    scale,
    displayScale: Number(scale.toFixed(2)),
    offset,
    dragX,
    isDraggingSlide,
    isZoomInteracting,
    settleDurationMs,
    settleEasing,
    trackTransitionReady,
    stageRef,
    imgRef,
    didMouseDragRef: mouse.didMouseDragRef,
    selectSlide,
    goPrev,
    goNext,
    handleDesktopZoomStep,
    cycleDesktopZoom,
    handleKeyDown,
    handleMouseDown: mouse.handleMouseDown,
    handleTouchStart: touch.handleTouchStart,
    handleTouchMove: touch.handleTouchMove,
    handleTouchEnd: touch.handleTouchEnd,
  }
}
