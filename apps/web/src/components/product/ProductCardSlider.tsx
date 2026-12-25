import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getProductCardSrcSet, IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { ProductImagePlaceholder } from './ProductImagePlaceholder'

interface ProductCardSliderProps {
  productId: string
  name: string
  images: string[]
  priority?: boolean
  activeIndex?: number
  onIndexChange?: (index: number) => void
  linkSearch?: { variant?: string }
}

const DRAG_LOCK_PX = 8
const VERTICAL_ABORT_PX = 10
const VELOCITY_THRESHOLD = 0.3

export function ProductCardSlider({
  productId,
  name,
  images,
  priority = false,
  activeIndex,
  onIndexChange,
  linkSearch,
}: ProductCardSliderProps) {
  const slides = images.filter((u) => typeof u === 'string' && u.trim().length > 0)
  const hasMultiple = slides.length > 1
  const initialIdx =
    activeIndex !== undefined && activeIndex >= 0 && activeIndex < slides.length ? activeIndex : 0
  const [index, setIndex] = useState(initialIdx)
  const [galleryActivated, setGalleryActivated] = useState(initialIdx > 0)
  const [isDragging, setIsDragging] = useState(false)
  const [dragOffsetPx, setDragOffsetPx] = useState(0)

  const prevActiveIndexRef = useRef<number | undefined>(activeIndex)
  const containerRef = useRef<HTMLDivElement>(null)
  const suppressClickRef = useRef(false)
  const dragRef = useRef<{
    pointerId: number | null
    startX: number
    startY: number
    startTime: number
    locked: 'horizontal' | 'vertical' | null
    lastDx: number
  }>({ pointerId: null, startX: 0, startY: 0, startTime: 0, locked: null, lastDx: 0 })

  useEffect(() => {
    if (activeIndex === undefined || activeIndex === prevActiveIndexRef.current) return
    prevActiveIndexRef.current = activeIndex
    if (activeIndex >= 0 && activeIndex < slides.length) {
      if (hasMultiple && !galleryActivated) setGalleryActivated(true)
      setIndex(activeIndex)
    }
  }, [activeIndex, slides.length, hasMultiple, galleryActivated])

  useEffect(() => {
    if (index >= slides.length && slides.length > 0) setIndex(0)
  }, [index, slides.length])

  const activateGallery = useCallback(() => {
    if (hasMultiple && !galleryActivated) setGalleryActivated(true)
  }, [hasMultiple, galleryActivated])

  const goTo = useCallback(
    (next: number) => {
      if (slides.length === 0) return
      activateGallery()
      const target = (next + slides.length) % slides.length
      prevActiveIndexRef.current = target
      setIndex(target)
      setDragOffsetPx(0)
      setIsDragging(false)
      onIndexChange?.(target)
    },
    [activateGallery, slides.length, onIndexChange],
  )

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!hasMultiple || (e.pointerType === 'mouse' && e.button !== 0)) return
    if ((e.target as HTMLElement).closest('button')) return
    activateGallery()
    suppressClickRef.current = false
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      locked: null,
      lastDx: 0,
    }
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current
    if (state.pointerId !== e.pointerId) return
    const dx = e.clientX - state.startX
    const dy = e.clientY - state.startY

    if (state.locked === null) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > VERTICAL_ABORT_PX) {
        state.locked = 'vertical'
        return
      }
      if (Math.abs(dx) >= DRAG_LOCK_PX && Math.abs(dx) >= Math.abs(dy)) {
        state.locked = 'horizontal'
        suppressClickRef.current = true
        setIsDragging(true)
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
      } else {
        return
      }
    }
    if (state.locked !== 'horizontal') return

    state.lastDx = dx
    const atEdge = (index === 0 && dx > 0) || (index === slides.length - 1 && dx < 0)
    setDragOffsetPx(atEdge ? dx * 0.25 : dx)
  }

  const finishDrag = (e: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const state = dragRef.current
    if (state.pointerId !== e.pointerId) return
    const wasHorizontal = state.locked === 'horizontal'
    const dx = state.lastDx
    const elapsed = Math.max(1, performance.now() - state.startTime)
    state.pointerId = null
    state.locked = null
    state.lastDx = 0

    if (!wasHorizontal) {
      setDragOffsetPx(0)
      setIsDragging(false)
      return
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch { /* ignore */ }

    if (!cancelled) {
      const width = containerRef.current?.clientWidth || 240
      const threshold = Math.min(56, width * 0.16)
      const velocity = Math.abs(dx) / elapsed
      if ((dx < -threshold || (dx < -16 && velocity > VELOCITY_THRESHOLD)) && index < slides.length - 1) {
        const nextIdx = index + 1
        prevActiveIndexRef.current = nextIdx
        setIndex(nextIdx)
        onIndexChange?.(nextIdx)
      } else if ((dx > threshold || (dx > 16 && velocity > VELOCITY_THRESHOLD)) && index > 0) {
        const nextIdx = index - 1
        prevActiveIndexRef.current = nextIdx
        setIndex(nextIdx)
        onIndexChange?.(nextIdx)
      }
    }

    setDragOffsetPx(0)
    setIsDragging(false)
    window.setTimeout(() => { suppressClickRef.current = false }, 80)
  }

  const handleClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault()
      e.stopPropagation()
      suppressClickRef.current = false
    }
  }

  if (slides.length === 0) {
    return (
      <div className="relative aspect-[3/4] overflow-hidden rounded-[10px] bg-[#F5F6F8] select-none">
        <Link to="/product/$productId" params={{ productId }} search={linkSearch} draggable={false} className="block h-full w-full">
          <ProductImagePlaceholder />
        </Link>
      </div>
    )
  }

  const renderedSlides = galleryActivated ? slides : slides.slice(0, 1)
  const trackTransform =
    isDragging && dragOffsetPx !== 0
      ? `translate3d(calc(-${index * 100}% + ${dragOffsetPx}px), 0, 0)`
      : `translate3d(-${index * 100}%, 0, 0)`

  return (
    <div
      ref={containerRef}
      onMouseEnter={activateGallery}
      onFocus={activateGallery}
      onTouchStart={activateGallery}
      onDragStart={(e) => e.preventDefault()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      onLostPointerCapture={(e) => finishDrag(e, true)}
      onClickCapture={handleClickCapture}
      className={`group/slider relative aspect-[3/4] overflow-hidden rounded-[10px] bg-[#F5F6F8] select-none ${
        hasMultiple ? (isDragging ? 'cursor-grabbing touch-pan-y' : 'cursor-grab touch-pan-y') : ''
      }`}
    >
      <div
        className={`flex h-full w-full ${isDragging ? 'will-change-transform' : ''}`}
        style={{
          transform: trackTransform,
          transition: isDragging ? 'none' : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {renderedSlides.map((src, i) => (
          <Link
            key={`${src}-${i}`}
            to="/product/$productId"
            params={{ productId }}
            search={linkSearch}
            draggable={false}
            className="block h-full w-full shrink-0"
          >
            <img
              src={optimizeImageUrl(src, IMAGE_WIDTHS.card)}
              srcSet={getProductCardSrcSet(src)}
              sizes="(max-width: 639px) 46vw, (max-width: 1023px) 30vw, 240px"
              alt={name}
              width={400}
              height={300}
              loading={priority && i === 0 ? 'eager' : 'lazy'}
              fetchPriority={priority && i === 0 ? 'high' : undefined}
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover"
            />
          </Link>
        ))}
      </div>

      {hasMultiple && (
        <>
          <button
            type="button"
            aria-label="Նախորդ նկարը"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); goTo(index - 1) }}
            className="pointer-events-auto absolute left-1.5 top-1/2 z-30 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#1A2433] opacity-0 shadow-sm backdrop-blur-xs transition-all duration-150 hover:bg-white hover:text-[#0E9F5A] group-hover/slider:opacity-100 sm:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            aria-label="Հաջորդ նկարը"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); goTo(index + 1) }}
            className="pointer-events-auto absolute right-1.5 top-1/2 z-30 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#1A2433] opacity-0 shadow-sm backdrop-blur-xs transition-all duration-150 hover:bg-white hover:text-[#0E9F5A] group-hover/slider:opacity-100 sm:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <div className="pointer-events-auto absolute bottom-1.5 left-1/2 z-20 flex -translate-x-1/2 items-center rounded-full bg-black/50 px-1 transition-[bottom] duration-200 sm:group-hover:bottom-[50px]">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Նկար ${i + 1}`}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); goTo(i) }}
                className="flex h-6 min-w-5 items-center justify-center"
              >
                <span
                  className={`h-1 rounded-full transition-[width,background-color] duration-250 sm:h-1.5 ${
                    i === index ? 'w-3.5 bg-white sm:w-4' : 'w-1 bg-white/60 sm:w-1.5'
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
