import type { HeroSlide } from '~/types/shop'

export interface HeroBannerProps {
  slides: HeroSlide[]
  hasDeals?: boolean
}

export interface ExtendedHeroSlide {
  slide: HeroSlide
  key: string
  realIndex: number
  isClone: boolean
}

export const AUTOPLAY_INTERVAL_MS = 6500

export function buildExtendedSlides(slides: HeroSlide[]): ExtendedHeroSlide[] {
  const count = slides.length
  if (count === 0) return []
  if (count === 1) {
    return [{ slide: slides[0], key: slides[0].id, realIndex: 0, isClone: false }]
  }
  return [
    {
      slide: slides[count - 1],
      key: `clone-prev-${slides[count - 1].id}`,
      realIndex: count - 1,
      isClone: true,
    },
    ...slides.map((slide, idx) => ({
      slide,
      key: slide.id,
      realIndex: idx,
      isClone: false,
    })),
    {
      slide: slides[0],
      key: `clone-next-${slides[0].id}`,
      realIndex: 0,
      isClone: true,
    },
  ]
}
