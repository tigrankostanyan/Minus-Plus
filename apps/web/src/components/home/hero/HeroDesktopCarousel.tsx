import type { KeyboardEvent, PointerEvent, RefObject, TransitionEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import type { HeroSlide } from '~/types/shop'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { resolveHeroSlideLabel, resolveHeroSlideTarget } from '~/utils/promoTargets'
import type { ExtendedHeroSlide } from './types'

interface HeroDesktopCarouselProps {
  slides: HeroSlide[]
  hasDeals?: boolean
  extendedSlides: ExtendedHeroSlide[]
  canLoop: boolean
  activeIndex: number
  trackIndex: number
  dragOffset: number
  isDragging: boolean
  isAnimating: boolean
  viewportRef: RefObject<HTMLElement | null>
  trackRef: RefObject<HTMLDivElement | null>
  onTrackTransitionEnd: (e: TransitionEvent<HTMLDivElement>) => void
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void
  onPointerDown: (e: PointerEvent<HTMLElement>) => void
  onPointerMove: (e: PointerEvent<HTMLElement>) => void
  onPointerEnd: (e: PointerEvent<HTMLElement>) => void
  onStepSlide: (delta: -1 | 1) => void
  onGoToSlide: (idx: number) => void
}

export function HeroDesktopCarousel({
  slides,
  hasDeals = false,
  extendedSlides,
  canLoop,
  activeIndex,
  trackIndex,
  dragOffset,
  isDragging,
  isAnimating,
  viewportRef,
  trackRef,
  onTrackTransitionEnd,
  onKeyDown,
  onPointerDown,
  onPointerMove,
  onPointerEnd,
  onStepSlide,
  onGoToSlide,
}: HeroDesktopCarouselProps) {
  const { categories } = useStoreConfig()
  const trackTransform =
    dragOffset === 0
      ? `translate3d(${-trackIndex * 100}%, 0, 0)`
      : `translate3d(calc(${-trackIndex * 100}% + ${dragOffset}px), 0, 0)`

  return (
    <section
      ref={viewportRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Գլխավոր առաջարկներ"
      tabIndex={canLoop ? 0 : undefined}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      className={`group/hero relative hidden aspect-[2.2/1] w-full overflow-hidden rounded-[10px] select-none touch-pan-y md:block ${
        canLoop ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
      }`}
    >
      <div
        ref={trackRef}
        onTransitionEnd={onTrackTransitionEnd}
        style={{
          transform: trackTransform,
          transition:
            isAnimating && !isDragging
              ? 'transform 850ms cubic-bezier(0.32, 0.72, 0, 1)'
              : 'none',
        }}
        className={`flex w-full ${isDragging || isAnimating ? 'will-change-transform' : ''}`}
      >
        {extendedSlides.map((item) => {
          const isActive = item.realIndex === activeIndex

          return (
            <Link
              key={item.key}
              to="/shop"
              search={resolveHeroSlideTarget(item.slide, categories, hasDeals)}
              tabIndex={item.isClone || !isActive ? -1 : undefined}
              aria-hidden={item.isClone || !isActive || undefined}
              draggable={false}
              onClick={(e) => {
                if (Math.abs(dragOffset) > 8) {
                  e.preventDefault()
                }
              }}
              className="group/slide relative block aspect-[2.2/1] w-full shrink-0 overflow-hidden"
            >
              <picture>
                <source
                  media="(min-width: 768px)"
                  srcSet={optimizeImageUrl(item.slide.image, IMAGE_WIDTHS.banner)}
                />
                <img
                  src={optimizeImageUrl(item.slide.image, IMAGE_WIDTHS.heroMobile)}
                  alt={resolveHeroSlideLabel(item.slide, categories)}
                  width={1200}
                  height={480}
                  loading={!item.isClone && item.realIndex === 0 ? 'eager' : 'lazy'}
                  fetchPriority={!item.isClone && item.realIndex === 0 ? 'high' : undefined}
                  decoding="async"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover/slide:scale-[1.02]"
                />
              </picture>
            </Link>
          )
        })}
      </div>

      {canLoop && (
        <>
          <button
            type="button"
            data-no-drag
            aria-label="Նախորդ սլայդը"
            onClick={() => onStepSlide(-1)}
            className="absolute left-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/60 text-[#1A2433] backdrop-blur-[2px] transition-[transform,background-color,color] duration-200 hover:scale-105 hover:bg-white active:scale-95"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            data-no-drag
            aria-label="Հաջորդ սլայդը"
            onClick={() => onStepSlide(1)}
            className="absolute right-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/60 text-[#1A2433] backdrop-blur-[2px] transition-[transform,background-color,color] duration-200 hover:scale-105 hover:bg-white active:scale-95"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 flex justify-center">
            <div data-no-drag className="pointer-events-auto flex items-center gap-1.5">
              {slides.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Սլայդ ${idx + 1}`}
                  aria-current={idx === activeIndex ? 'true' : undefined}
                  onClick={() => onGoToSlide(idx)}
                  className="flex h-5 w-5 items-center justify-center rounded-full"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full transition-colors duration-200 ${
                      idx === activeIndex
                        ? 'bg-[#1FD37F] ring-2 ring-white/40'
                        : 'bg-white/75 hover:bg-white'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
