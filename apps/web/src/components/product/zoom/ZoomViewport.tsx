import type { MouseEvent, RefObject, TouchEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { SLIDE_GAP_PX } from '~/utils/zoomSwipe'

interface ZoomViewportProps {
  name: string
  images: string[]
  activeIndex: number
  scale: number
  offset: { x: number; y: number }
  dragX: number
  isDraggingSlide: boolean
  isZoomInteracting: boolean
  settleDurationMs: number
  settleEasing: string
  trackTransitionReady: boolean
  stageRef: RefObject<HTMLDivElement | null>
  imgRef: RefObject<HTMLImageElement | null>
  didMouseDragRef: RefObject<boolean>
  onClose: () => void
  onGoPrev: () => void
  onGoNext: () => void
  onCycleDesktopZoom: () => void
  onMouseDown: (e: MouseEvent<HTMLDivElement>) => void
  onTouchStart: (e: TouchEvent<HTMLDivElement>) => void
  onTouchMove: (e: TouchEvent<HTMLDivElement>) => void
  onTouchEnd: (e: TouchEvent<HTMLDivElement>) => void
}

export function ZoomViewport({
  name,
  images,
  activeIndex,
  scale,
  offset,
  dragX,
  isDraggingSlide,
  isZoomInteracting,
  settleDurationMs,
  settleEasing,
  trackTransitionReady,
  stageRef,
  imgRef,
  didMouseDragRef,
  onClose,
  onGoPrev,
  onGoNext,
  onCycleDesktopZoom,
  onMouseDown,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
}: ZoomViewportProps) {
  return (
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
      onMouseDown={onMouseDown}
      onMouseMove={(e) => {
        if (!imgRef.current || isZoomInteracting || scale <= 1) return
        const rect = e.currentTarget.getBoundingClientRect()
        const x = ((e.clientX - rect.left) / rect.width) * 100
        const y = ((e.clientY - rect.top) / rect.height) * 100
        imgRef.current.style.transformOrigin = `${x}% ${y}%`
      }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      className="relative aspect-square w-[min(100%,64dvh)] select-none touch-none overflow-hidden rounded-[10px] sm:aspect-[4/3] sm:w-[min(100%,93dvh,880px)]"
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
              className="relative flex h-full w-full shrink-0 items-center justify-center overflow-hidden rounded-[10px]"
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
                  // Desktop click cycles zoom; touch devices rely on pinch and double-tap
                  if (window.matchMedia('(pointer: fine)').matches) {
                    onCycleDesktopZoom()
                  }
                }}
                className={`max-h-full max-w-full h-auto w-auto select-none rounded-[10px] object-contain shadow-2xl will-change-transform ${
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
              onGoPrev()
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
              onGoNext()
            }}
            className="absolute right-2.5 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#253D4E] shadow-lg transition-colors hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white sm:right-3 sm:flex sm:h-10 sm:w-10"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}
    </div>
  )
}
