import type Lenis from 'lenis'

export const SMOOTH_SCROLL_LERP = {
  default: 0.16,
  catalog: 0.22,
} as const

let activeLenis: Lenis | null = null
let pauseCount = 0

/** Returns a crisper damping factor on `/shop` catalog & filter routes. */
export function getSmoothScrollLerp(pathname: string): number {
  return pathname === '/shop' || pathname.startsWith('/shop/')
    ? SMOOTH_SCROLL_LERP.catalog
    : SMOOTH_SCROLL_LERP.default
}

/** Enables Lenis only on desktop fine-pointer devices without reduced-motion preference. */
export function shouldEnableSmoothScroll(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return false
  }
  return (
    window.matchMedia('(pointer: fine)').matches &&
    window.matchMedia('(hover: hover)').matches
  )
}

export function setActiveLenis(instance: Lenis | null): void {
  activeLenis = instance
  if (instance && pauseCount > 0) {
    instance.stop()
  }
}

export function getActiveLenis(): Lenis | null {
  return activeLenis
}

/** Reference-counted pause so stacked modals/overlays keep background scroll stopped. */
export function pauseSmoothScroll(): void {
  if (pauseCount === 0) {
    activeLenis?.stop()
  }
  pauseCount += 1
}

export function resumeSmoothScroll(): void {
  if (pauseCount === 0) return
  pauseCount -= 1
  if (pauseCount === 0) {
    activeLenis?.start()
  }
}

export function updateSmoothScrollLerp(pathname: string): void {
  if (activeLenis) {
    activeLenis.options.lerp = getSmoothScrollLerp(pathname)
  }
}

/** Cancels residual wheel inertia before route transitions. */
export function stopSmoothScrollMomentum(): void {
  if (typeof window === 'undefined' || !activeLenis || pauseCount > 0) return
  activeLenis.scrollTo(window.scrollY, { immediate: true, force: true })
}

/** Syncs Lenis internal target/scroll with native scroll restoration after route change. */
export function syncSmoothScrollPosition(): void {
  if (typeof window === 'undefined' || !activeLenis) return
  activeLenis.resize()
  if (pauseCount === 0) {
    activeLenis.scrollTo(window.scrollY, { immediate: true, force: true })
  }
}

export function resizeSmoothScroll(): void {
  activeLenis?.resize()
}

export function scrollPageToTop(options?: { immediate?: boolean }): void {
  if (typeof window === 'undefined') return

  const immediate = Boolean(options?.immediate)

  if (activeLenis && pauseCount === 0) {
    if (immediate) {
      activeLenis.scrollTo(0, { immediate: true })
    } else {
      activeLenis.scrollTo(0, {
        duration: 0.45,
        easing: (t) => 1 - Math.pow(1 - t, 3),
      })
    }
    return
  }

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  window.scrollTo({
    top: 0,
    behavior: immediate || prefersReducedMotion ? 'auto' : 'smooth',
  })
}
