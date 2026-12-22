import type { RefObject } from 'react'
import { Link } from '@tanstack/react-router'
import type { HeroSlide } from '~/types/shop'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

interface HeroMobileCarouselProps {
  slides: HeroSlide[]
  mobileIndex: number
  mobileTrackRef: RefObject<HTMLDivElement | null>
  onScroll: () => void
  onTouchStateChange: (touching: boolean) => void
  onSelectSlide: (idx: number) => void
}

export function HeroMobileCarousel({
  slides,
  mobileIndex,
  mobileTrackRef,
  onScroll,
  onTouchStateChange,
  onSelectSlide,
}: HeroMobileCarouselProps) {
  const hasMultiple = slides.length > 1

  return (
    <section aria-label="Գլխավոր առաջարկներ" className="md:hidden">
      <div
        ref={mobileTrackRef}
        onScroll={hasMultiple ? onScroll : undefined}
        onTouchStart={hasMultiple ? () => onTouchStateChange(true) : undefined}
        onTouchEnd={hasMultiple ? () => onTouchStateChange(false) : undefined}
        onTouchCancel={hasMultiple ? () => onTouchStateChange(false) : undefined}
        style={hasMultiple ? { WebkitOverflowScrolling: 'touch' } : undefined}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-1"
      >
        {slides.map((item, idx) => (
          <Link
            key={item.id}
            to="/shop"
            search={item.category ? { category: item.category } : undefined}
            className={`group relative block aspect-[2/1] min-h-[125px] shrink-0 snap-start snap-always overflow-hidden rounded-[10px] ${
              hasMultiple ? 'w-[88%]' : 'w-full'
            }`}
          >
            <img
              src={optimizeImageUrl(item.image, IMAGE_WIDTHS.heroMobile)}
              alt={item.title || 'Գլխավոր սլայդ'}
              width={640}
              height={320}
              loading={idx === 0 ? 'eager' : 'lazy'}
              fetchPriority={idx === 0 ? 'high' : undefined}
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]"
            />
          </Link>
        ))}
      </div>

      {hasMultiple && (
        <div className="mt-2.5 flex items-center justify-center gap-1.5">
          {slides.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Սլայդ ${idx + 1}`}
              onClick={() => onSelectSlide(idx)}
              className="flex h-6 min-w-5 items-center justify-center"
            >
              <span
                className={`h-2 w-2 rounded-full transition-colors duration-300 ${
                  idx === mobileIndex ? 'bg-[#10B468]' : 'bg-black/20'
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
