import {
  useCallback,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getProductCardSrcSet, IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

interface ProductCardSliderProps {
  productId: string
  name: string
  images: string[]
  priority?: boolean
}

const DRAG_LOCK_PX = 6
const VERTICAL_ABORT_PX = 8
const VELOCITY_THRESHOLD = 0.35

export function ProductCardSlider({
  productId,
  name,
  images,
  priority = false,
}: ProductCardSliderProps) {
  const slides = images.length > 0 ? images : ['']
  const hasMultiple = slides.length > 1
  const [index, setIndex] = useState(0)
  const [galleryActivated, setGalleryActivated] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const dragStateRef = useRef<{
    pointerId: number | null
    startX: number
    startY: number
    startTime: number
    locked: 'horizontal' | 'vertical' | null
    lastDx: number
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    locked: null,
    lastDx: 0,
  })
  const suppressClickRef = useRef(false)

  const activateGallery = useCallback(() => {
    if (hasMultiple && !galleryActivated) {
      setGalleryActivated(true)
    }
  }, [hasMultiple, galleryActivated])

  const goTo = useCallback(
    (next: number) => {
      activateGallery()
      const target = (next + slides.length) % slides.length
      setIndex(target)
    },
    [activateGallery, slides.length],
  )

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!hasMultiple) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if ((e.target as HTMLElement).closest('button')) return

    activateGallery()
    suppressClickRef.current = false
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      locked: null,
      lastDx: 0,
    }
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current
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
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          // Ignore if pointer capture is unavailable
        }
      } else {
        return
      }
    }

    if (state.locked !== 'horizontal') return

    state.lastDx = dx
    const atEdge = (index === 0 && dx > 0) || (index === slides.length - 1 && dx < 0)
    const visualDx = atEdge ? dx * 0.28 : dx
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(calc(-${index * 100}% + ${visualDx}px), 0, 0)`
    }
  }

  const finishDrag = (e: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const state = dragStateRef.current
    if (state.pointerId !== e.pointerId) return

    const wasHorizontal = state.locked === 'horizontal'
    const dx = state.lastDx
    const elapsed = Math.max(1, performance.now() - state.startTime)

    state.pointerId = null
    state.locked = null
    state.lastDx = 0

    if (!wasHorizontal) return

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // Ignore release errors
    }

    let targetIndex = index
    if (!cancelled) {
      const width = containerRef.current?.clientWidth || 240
      const distanceThreshold = Math.min(64, width * 0.18)
      const velocity = Math.abs(dx) / elapsed

      if ((dx < -distanceThreshold || (dx < -16 && velocity > VELOCITY_THRESHOLD)) && index < slides.length - 1) {
        targetIndex = Math.min(slides.length - 1, index + 1)
        setIndex(targetIndex)
      } else if ((dx > distanceThreshold || (dx > 16 && velocity > VELOCITY_THRESHOLD)) && index > 0) {
        targetIndex = Math.max(0, index - 1)
        setIndex(targetIndex)
      }
    }

    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(-${targetIndex * 100}%, 0, 0)`
    }
    setIsDragging(false)

    window.setTimeout(() => {
      suppressClickRef.current = false
    }, 60)
  }

  const handleClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault()
      e.stopPropagation()
      suppressClickRef.current = false
    }
  }

  const handleArrow = (e: MouseEvent, step: number) => {
    e.preventDefault()
    e.stopPropagation()
    goTo(index + step)
  }

  const renderedSlides = galleryActivated ? slides : slides.slice(0, 1)

  return (
    <div
      ref={containerRef}
      onMouseEnter={activateGallery}
      onFocus={activateGallery}
      onTouchStart={activateGallery}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      onClickCapture={handleClickCapture}
      className={`group/slider relative mb-2 aspect-square overflow-hidden rounded-xl bg-[#F7F9F8] select-none sm:mb-3 sm:aspect-[4/3] sm:rounded-2xl ${
        hasMultiple
          ? isDragging
            ? 'cursor-grabbing touch-pan-y'
            : 'cursor-grab touch-pan-y'
          : ''
      }`}
    >
      <div
        ref={trackRef}
        className={`flex h-full w-full ${isDragging ? 'will-change-transform' : ''}`}
        style={{
          transform: `translate3d(-${index * 100}%, 0, 0)`,
          transition: isDragging
            ? 'none'
            : 'transform 480ms cubic-bezier(0.25, 0.8, 0.25, 1)',
        }}
      >
        {renderedSlides.map((src, i) => (
          <Link
            key={`${src}-${i}`}
            to="/product/$productId"
            params={{ productId }}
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
            onClick={(e) => handleArrow(e, -1)}
            className="absolute left-2 top-1/2 z-10 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#253D4E] shadow-sm opacity-0 transition-[opacity,background-color,color,transform] duration-300 ease-[cubic-bezier(0.25,0.8,0.25,1)] hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white focus-visible:opacity-100 group-hover/slider:opacity-100 sm:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Հաջորդ նկարը"
            onClick={(e) => handleArrow(e, 1)}
            className="absolute right-2 top-1/2 z-10 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#253D4E] shadow-sm opacity-0 transition-[opacity,background-color,color,transform] duration-300 ease-[cubic-bezier(0.25,0.8,0.25,1)] hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white focus-visible:opacity-100 group-hover/slider:opacity-100 sm:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <div className="pointer-events-auto absolute bottom-1.5 left-1/2 z-10 flex -translate-x-1/2 items-center rounded-full bg-black/50 px-1">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Նկար ${i + 1}`}
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  goTo(i)
                }}
                className="flex h-6 min-w-6 items-center justify-center"
              >
                <span
                  className={`h-1 rounded-full transition-[width,background-color] duration-300 ease-[cubic-bezier(0.25,0.8,0.25,1)] sm:h-1.5 ${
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
