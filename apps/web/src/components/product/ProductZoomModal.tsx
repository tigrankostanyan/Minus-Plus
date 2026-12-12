import { useEffect, useRef, useState, type MouseEvent, type TouchEvent } from 'react'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import { ModalDialog } from '~/components/common/ModalDialog'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import {
  SLIDE_GAP_PX,
  applyEdgeResistance,
  computeSettleDuration,
  resolveSwipeTargetIndex,
} from '~/utils/zoomSwipe'

interface ProductZoomModalProps {
  open: boolean
  name: string
  images: string[]
  activeIndex: number
  onIndexChange: (idx: number) => void
  onClose: () => void
}

const DESKTOP_ZOOM_STEPS = [1, 1.75, 2.5]
const MIN_SCALE = 1
const MAX_SCALE = 4
const DEFAULT_SETTLE_MS = 560
const CLICK_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'
const SWIPE_EASING = 'cubic-bezier(0.25, 0.85, 0.3, 1)'

function clamp(val: number, min: number, max: number) {
  return Math.min(max, Math.max(min, val))
}

function getTouchDistance(
  t1: { clientX: number; clientY: number },
  t2: { clientX: number; clientY: number },
) {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)
}

export function ProductZoomModal({
  open,
  name,
  images,
  activeIndex,
  onIndexChange,
  onClose,
}: ProductZoomModalProps) {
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
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([])
  const mouseCleanupRef = useRef<(() => void) | null>(null)
  const didMouseDragRef = useRef(false)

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

  // Enable slide transition only after initial modal mount so opening directly on slide N doesn't animate from 0
  useEffect(() => {
    if (!open) {
      setTrackTransitionReady(false)
      setDragX(0)
      setIsDraggingSlide(false)
      gestureRef.current.mode = 'none'
      gestureRef.current.currentDragX = 0
      mouseCleanupRef.current?.()
      mouseCleanupRef.current = null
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

  // Reset zoom/pan cleanly when active slide changes or modal closes
  useEffect(() => {
    setScale(1)
    setOffset({ x: 0, y: 0 })
    setIsZoomInteracting(false)
    if (imgRef.current) {
      imgRef.current.style.transformOrigin = '50% 50%'
    }
  }, [activeIndex, open])

  // Keep active thumbnail centered smoothly when switching images
  useEffect(() => {
    if (!open) return
    thumbRefs.current[activeIndex]?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    })
  }, [activeIndex, open])

  useEffect(() => {
    return () => {
      mouseCleanupRef.current?.()
      mouseCleanupRef.current = null
    }
  }, [])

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

  const goPrev = () => {
    if (images.length <= 1) return
    setSettleDurationMs(DEFAULT_SETTLE_MS)
    setSettleEasing(CLICK_EASING)
    onIndexChange((activeIndex - 1 + images.length) % images.length)
  }

  const goNext = () => {
    if (images.length <= 1) return
    setSettleDurationMs(DEFAULT_SETTLE_MS)
    setSettleEasing(CLICK_EASING)
    onIndexChange((activeIndex + 1) % images.length)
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
          g.lastTime === g.startTime
            ? instantVx
            : 0.65 * instantVx + 0.35 * g.velocityX
        g.lastX = touch.clientX
        g.lastTime = now
      }

      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        g.didMove = true
      }

      if (g.mode === 'pending' && Math.hypot(dx, dy) > 4) {
        if (images.length > 1 && Math.abs(dx) >= Math.abs(dy) * 0.75) {
          g.mode = 'swipe'
          setIsDraggingSlide(true)
        } else {
          g.mode = 'none'
        }
      }

      if (g.mode === 'pan') {
        setOffset(clampOffset(g.startOffsetX + dx, g.startOffsetY + dy, scale))
      } else if (g.mode === 'swipe' && images.length > 1) {
        const stageWidth = stageRef.current?.clientWidth || 360
        const resisted = applyEdgeResistance(dx, activeIndex, images.length, stageWidth)
        g.currentDragX = resisted
        setDragX(resisted)
      }
    }
  }

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const g = gestureRef.current

    // If transitioning from 2 fingers to 1 finger while zoomed, switch smoothly to pan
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

    if (g.mode === 'swipe' && images.length > 1) {
      const stageWidth = stageRef.current?.clientWidth || 360
      const finalDx = g.currentDragX
      const vx = Date.now() - g.lastTime < 90 ? g.velocityX : 0
      const targetIdx = resolveSwipeTargetIndex({
        dx: finalDx,
        velocityX: vx,
        activeIndex,
        slideCount: images.length,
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

    // Snap back cleanly if barely zoomed
    if (scale < 1.05) {
      setScale(1)
      setOffset({ x: 0, y: 0 })
    }

    // Double-tap to toggle zoom on touch devices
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

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || scale > 1.02 || images.length <= 1) return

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
        currentDragX = applyEdgeResistance(dx, activeIndex, images.length, stageWidth)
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
        slideCount: images.length,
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

  const handleKeyDown = (e: KeyboardEvent) => {
    if (images.length <= 1) return
    if (e.key === 'ArrowRight') goNext()
    if (e.key === 'ArrowLeft') goPrev()
  }

  const displayScale = Number(scale.toFixed(2))

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      ariaLabel={name}
      overlayClassName="bg-black/88 backdrop-blur-md"
      frameClassName="flex flex-col items-center justify-center p-3 min-[380px]:p-4 sm:p-6"
      contentClassName="flex w-full flex-col items-center justify-center"
      onKeyDown={handleKeyDown}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mb-3 flex w-[min(100%,64dvh)] items-center justify-between gap-2 text-white sm:w-[min(100%,93dvh,880px)]"
      >
        <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-white/90">
          <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold tabular-nums text-white">
            {activeIndex + 1} / {images.length}
          </span>
          <span className="hidden truncate text-white/80 sm:inline">{name}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-1.5 sm:flex sm:gap-2">
            <button
              type="button"
              onClick={() => handleDesktopZoomStep(-1)}
              aria-label="Փոքրացնել"
              className="rounded-xl bg-white/15 p-2 transition-colors hover:bg-white/25"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-10 text-center text-xs font-bold tabular-nums">
              {displayScale}x
            </span>
            <button
              type="button"
              onClick={() => handleDesktopZoomStep(1)}
              aria-label="Մեծացնել"
              className="rounded-xl bg-white/15 p-2 transition-colors hover:bg-white/25"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Փակել"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-rose-500/80 sm:ml-2 sm:h-9 sm:w-9 sm:rounded-xl"
          >
            <X className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        data-modal-allow-touch="true"
        onClick={(e) => {
          e.stopPropagation()
          if (didMouseDragRef.current) {
            didMouseDragRef.current = false
            return
          }
          if (scale <= 1) {
            onClose()
          }
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={(e) => {
          if (!imgRef.current || isZoomInteracting || scale <= 1) return
          const rect = e.currentTarget.getBoundingClientRect()
          const x = ((e.clientX - rect.left) / rect.width) * 100
          const y = ((e.clientY - rect.top) / rect.height) * 100
          imgRef.current.style.transformOrigin = `${x}% ${y}%`
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="relative aspect-square w-[min(100%,64dvh)] select-none touch-none overflow-hidden rounded-2xl sm:aspect-[4/3] sm:w-[min(100%,93dvh,880px)] sm:rounded-3xl"
      >
        <div
          className="flex h-full w-full will-change-transform"
          style={{
            gap: `${SLIDE_GAP_PX}px`,
            transform: `translate3d(calc(${-activeIndex} * (100% + ${SLIDE_GAP_PX}px) + ${dragX}px), 0, 0)`,
            transition:
              isDraggingSlide || !trackTransitionReady
                ? 'none'
                : `transform ${settleDurationMs}ms ${settleEasing}`,
          }}
        >
          {images.map((src, i) => {
            const isActive = i === activeIndex
            return (
              <div
                key={`${src}-zoom-${i}`}
                className="relative flex h-full w-full shrink-0 items-center justify-center overflow-hidden rounded-2xl sm:rounded-3xl"
              >
                <img
                  ref={isActive ? imgRef : undefined}
                  src={optimizeImageUrl(src, IMAGE_WIDTHS.zoom)}
                  alt={name}
                  loading={Math.abs(i - activeIndex) <= 1 ? 'eager' : 'lazy'}
                  decoding="async"
                  draggable={false}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (e.detail === 0) return
                    if (didMouseDragRef.current) {
                      didMouseDragRef.current = false
                      return
                    }
                    // Desktop mouse click cycles zoom; touch devices use pinch & double-tap
                    if (window.matchMedia('(pointer: fine)').matches) {
                      cycleDesktopZoom()
                    }
                  }}
                  className={`max-h-full max-w-full h-auto w-auto select-none rounded-2xl object-contain shadow-2xl will-change-transform sm:rounded-3xl ${
                    isZoomInteracting ? '' : 'transition-transform duration-200 ease-out'
                  } ${scale > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
                  style={
                    isActive
                      ? {
                          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
                        }
                      : undefined
                  }
                />
              </div>
            )
          })}
        </div>

        {images.length > 1 && scale <= 1.05 && (
          <>
            <button
              type="button"
              aria-label="Նախորդ նկարը"
              onClick={(e) => {
                e.stopPropagation()
                goPrev()
              }}
              className="absolute left-2.5 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#253D4E] shadow-lg transition-colors hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white sm:left-3 sm:flex sm:h-10 sm:w-10"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Հաջորդ նկարը"
              onClick={(e) => {
                e.stopPropagation()
                goNext()
              }}
              className="absolute right-2.5 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#253D4E] shadow-lg transition-colors hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white sm:right-3 sm:flex sm:h-10 sm:w-10"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-4 flex max-w-full gap-2 overflow-x-auto pb-1 sm:gap-2.5"
        >
          {images.map((img, i) => (
            <button
              key={`${img}-modal-${i}`}
              ref={(el) => {
                thumbRefs.current[i] = el
              }}
              type="button"
              onClick={() => {
                setSettleDurationMs(DEFAULT_SETTLE_MS)
                setSettleEasing(CLICK_EASING)
                onIndexChange(i)
              }}
              className={`h-14 w-14 aspect-square shrink-0 overflow-hidden rounded-xl border-2 transition-all sm:h-16 sm:w-16 ${
                i === activeIndex
                  ? 'border-[#1FD37F] scale-105'
                  : 'border-white/30 opacity-65 hover:opacity-100'
              }`}
            >
              <img
                src={optimizeImageUrl(img, IMAGE_WIDTHS.thumb)}
                alt={name}
                decoding="async"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </ModalDialog>
  )
}
