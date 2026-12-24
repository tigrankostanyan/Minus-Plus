import { memo } from 'react'
import { HeroDesktopCarousel } from './hero/HeroDesktopCarousel'
import { HeroMobileCarousel } from './hero/HeroMobileCarousel'
import type { HeroBannerProps } from './hero/types'
import { useHeroDesktopControls } from './hero/useHeroDesktopControls'
import { useHeroDesktopTrack } from './hero/useHeroDesktopTrack'
import { useHeroMobileCarousel } from './hero/useHeroMobileCarousel'

export const HeroBanner = memo(function HeroBanner({ slides, hasDeals = false }: HeroBannerProps) {
  const track = useHeroDesktopTrack(slides)
  const desktop = useHeroDesktopControls({
    canLoop: track.canLoop,
    count: track.count,
    trackIndex: track.trackIndex,
    trackIndexRef: track.trackIndexRef,
    normalizeCloneIfNeeded: track.normalizeCloneIfNeeded,
    setIsAnimating: track.setIsAnimating,
    commitTrackIndex: track.commitTrackIndex,
    stepTrack: track.stepTrack,
    goToTrack: track.goToTrack,
  })
  const mobile = useHeroMobileCarousel(track.count, track.canLoop)

  if (track.count === 0) return null

  return (
    <>
      <h1 className="sr-only">{slides[0].title}</h1>
      <HeroMobileCarousel
        slides={slides}
        hasDeals={hasDeals}
        mobileIndex={mobile.mobileIndex}
        mobileTrackRef={mobile.mobileTrackRef}
        onScroll={mobile.handleMobileScroll}
        onTouchStateChange={mobile.setIsMobileTouching}
        onSelectSlide={mobile.scrollMobileTo}
      />
      <HeroDesktopCarousel
        slides={slides}
        hasDeals={hasDeals}
        extendedSlides={track.extendedSlides}
        canLoop={track.canLoop}
        activeIndex={track.activeIndex}
        trackIndex={track.trackIndex}
        dragOffset={desktop.dragOffset}
        isDragging={desktop.isDragging}
        isAnimating={track.isAnimating}
        viewportRef={desktop.viewportRef}
        trackRef={track.trackRef}
        onTrackTransitionEnd={track.handleTrackTransitionEnd}
        onKeyDown={desktop.handleKeyDown}
        onPointerDown={desktop.handlePointerDown}
        onPointerMove={desktop.handlePointerMove}
        onPointerEnd={desktop.finishPointerDrag}
        onStepSlide={desktop.stepSlide}
        onGoToSlide={desktop.goToSlide}
      />
    </>
  )
})
