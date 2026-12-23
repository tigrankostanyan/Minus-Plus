import { useEffect, useRef } from 'react'
import { useRouter, useRouterState } from '@tanstack/react-router'
import type Lenis from 'lenis'
import {
  getSmoothScrollLerp,
  resizeSmoothScroll,
  setActiveLenis,
  shouldEnableSmoothScroll,
  stopSmoothScrollMomentum,
  syncSmoothScrollPosition,
  updateSmoothScrollLerp,
} from '~/lib/smoothScroll'

/**
 * Mounts Lenis smooth scrolling on storefront routes for desktop fine-pointer devices,
 * keeping mobile/touch on native scrolling and syncing with TanStack Router navigation.
 */
export function useSmoothScroll(): void {
  const router = useRouter()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const searchStr = useRouterState({ select: (s) => s.location.searchStr })

  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname
  const prevPathnameRef = useRef(pathname)
  const prevSearchRef = useRef(searchStr)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }

    let disposed = false
    let loading = false
    let lenisInstance: Lenis | null = null
    let rafId: number | null = null
    let keepAliveUntil = 0

    const stopRaf = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
    }

    const tick = (time: number) => {
      rafId = null
      if (disposed || !lenisInstance) return
      lenisInstance.raf(time)
      const active =
        lenisInstance.isScrolling ||
        Math.abs(lenisInstance.velocity) > 0.01 ||
        performance.now() < keepAliveUntil
      if (active) {
        rafId = requestAnimationFrame(tick)
      }
    }

    const wakeRaf = (durationMs = 350) => {
      if (disposed || !lenisInstance) return
      keepAliveUntil = Math.max(keepAliveUntil, performance.now() + durationMs)
      if (rafId === null) {
        rafId = requestAnimationFrame(tick)
      }
    }

    const destroyLenis = () => {
      stopRaf()
      if (lenisInstance) {
        lenisInstance.destroy()
        lenisInstance = null
      }
      setActiveLenis(null)
    }

    const syncEnabled = async () => {
      if (disposed) return

      if (!shouldEnableSmoothScroll()) {
        destroyLenis()
        return
      }

      if (lenisInstance || loading) return
      loading = true

      try {
        const { default: LenisCtor } = await import('lenis')
        if (disposed || !shouldEnableSmoothScroll() || lenisInstance) return

        const instance = new LenisCtor({
          lerp: getSmoothScrollLerp(pathnameRef.current),
          smoothWheel: true,
          syncTouch: false,
          wheelMultiplier: 1,
          orientation: 'vertical',
          gestureOrientation: 'vertical',
          autoRaf: false,
          autoResize: true,
          anchors: true,
        })

        // Also wake RAF when anchor clicks or programmatic scrollTo invoke scroll
        const origScrollTo = instance.scrollTo.bind(instance)
        instance.scrollTo = ((...args: Parameters<Lenis['scrollTo']>) => {
          wakeRaf(800)
          return origScrollTo(...args)
        }) as Lenis['scrollTo']

        lenisInstance = instance
        setActiveLenis(instance)
        wakeRaf(500)
      } catch {
        // Allow retry on next wheel if chunk load failed transiently
      } finally {
        loading = false
      }
    }

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const finePointerQuery = window.matchMedia('(pointer: fine)')
    const hoverQuery = window.matchMedia('(hover: hover)')
    const queries = [reducedMotionQuery, finePointerQuery, hoverQuery]

    const handleMediaChange = () => {
      void syncEnabled()
    }

    for (const mq of queries) {
      mq.addEventListener('change', handleMediaChange)
    }

    const onWheel = () => {
      if (!lenisInstance) {
        void syncEnabled()
      } else {
        wakeRaf(450)
      }
    }
    const onScrollOrKey = () => {
      if (lenisInstance) wakeRaf(250)
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('scroll', onScrollOrKey, { passive: true })
    window.addEventListener('keydown', onScrollOrKey, { passive: true })

    return () => {
      disposed = true
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('scroll', onScrollOrKey)
      window.removeEventListener('keydown', onScrollOrKey)
      for (const mq of queries) {
        mq.removeEventListener('change', handleMediaChange)
      }
      destroyLenis()
    }
  }, [])

  useEffect(() => {
    return router.subscribe('onBeforeNavigate', ({ fromLocation, toLocation }) => {
      if (fromLocation?.pathname !== toLocation.pathname) {
        stopSmoothScrollMomentum()
      }
    })
  }, [router])

  useEffect(() => {
    if (pathname === prevPathnameRef.current) return
    prevPathnameRef.current = pathname
    prevSearchRef.current = searchStr

    updateSmoothScrollLerp(pathname)
    syncSmoothScrollPosition()

    const rafId = requestAnimationFrame(() => {
      syncSmoothScrollPosition()
    })

    return () => cancelAnimationFrame(rafId)
  }, [pathname, searchStr])

  useEffect(() => {
    if (searchStr === prevSearchRef.current) return
    prevSearchRef.current = searchStr

    const rafId = requestAnimationFrame(() => {
      resizeSmoothScroll()
    })

    return () => cancelAnimationFrame(rafId)
  }, [searchStr])
}
