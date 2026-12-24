import { useEffect } from 'react'
import {
  pauseSmoothScroll,
  resumeSmoothScroll,
  syncSmoothScrollPosition,
} from '~/lib/smoothScroll'

let lockCount = 0
let savedScrollY = 0
let lockedLocationKey = ''
let savedHtmlOverflow = ''
let savedHtmlOverscroll = ''
let savedBodyPaddingRight = ''
let cleanupTouchListeners: (() => void) | null = null
let cleanupScrollGuard: (() => void) | null = null

interface ScrollableAncestors {
  vertical: HTMLElement | null
  horizontal: HTMLElement | null
}

function findScrollableAncestors(target: EventTarget | null): ScrollableAncestors {
  let vertical: HTMLElement | null = null
  let horizontal: HTMLElement | null = null
  let el = target instanceof HTMLElement ? target : target instanceof Element ? target.parentElement : null
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el)
    if (!vertical && (style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
      vertical = el
    }
    if (!horizontal && (style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1) {
      horizontal = el
    }
    if (vertical && horizontal) break
    el = el.parentElement
  }
  return { vertical, horizontal }
}

function attachTouchScrollGuard(): () => void {
  let startTouchX = 0
  let startTouchY = 0
  let lastTouchX = 0
  let lastTouchY = 0
  let allowTouch = false
  let axis: 'x' | 'y' | null = null
  let cachedAncestors: ScrollableAncestors = { vertical: null, horizontal: null }

  const onTouchStart = (e: TouchEvent) => {
    axis = null
    allowTouch =
      e.touches.length > 1 ||
      (e.target instanceof Element && Boolean(e.target.closest('[data-modal-allow-touch="true"]')))
    if (e.touches.length === 1) {
      startTouchX = e.touches[0].clientX
      startTouchY = e.touches[0].clientY
      lastTouchX = startTouchX
      lastTouchY = startTouchY
      cachedAncestors = allowTouch ? { vertical: null, horizontal: null } : findScrollableAncestors(e.target)
    }
  }

  const onTouchMove = (e: TouchEvent) => {
    if (allowTouch || e.touches.length > 1) return

    const currentX = e.touches[0]?.clientX ?? lastTouchX
    const currentY = e.touches[0]?.clientY ?? lastTouchY
    const deltaX = currentX - lastTouchX
    const deltaY = currentY - lastTouchY
    lastTouchX = currentX
    lastTouchY = currentY

    if (axis === null) {
      const totalDx = Math.abs(currentX - startTouchX)
      const totalDy = Math.abs(currentY - startTouchY)
      if (totalDx > 3 || totalDy > 3) {
        axis = totalDx > totalDy ? 'x' : 'y'
      }
    }

    if (axis === 'x') {
      const horiz = cachedAncestors.horizontal
      if (!horiz) {
        if (e.cancelable) e.preventDefault()
        return
      }
      const atLeft = horiz.scrollLeft <= 0
      const atRight = horiz.scrollLeft + horiz.clientWidth >= horiz.scrollWidth - 1
      if ((deltaX > 0 && atLeft) || (deltaX < 0 && atRight)) {
        if (e.cancelable) e.preventDefault()
      }
      return
    }

    const scrollable = cachedAncestors.vertical
    if (!scrollable) {
      if (e.cancelable) e.preventDefault()
      return
    }

    const atTop = scrollable.scrollTop <= 0
    const atBottom = scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 1
    if ((deltaY > 0 && atTop) || (deltaY < 0 && atBottom)) {
      if (e.cancelable) e.preventDefault()
    }
  }

  document.addEventListener('touchstart', onTouchStart, { passive: true })
  document.addEventListener('touchmove', onTouchMove, { passive: false })

  return () => {
    document.removeEventListener('touchstart', onTouchStart)
    document.removeEventListener('touchmove', onTouchMove)
  }
}

function getLocationKey(): string {
  return `${window.location.pathname}${window.location.search}`
}

function restoreScrollPosition(): void {
  try {
    window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' as ScrollBehavior })
  } catch {
    window.scrollTo(0, savedScrollY)
  }
}

function attachScrollPositionGuard(): () => void {
  const onScroll = () => {
    if (getLocationKey() !== lockedLocationKey) return
    const currentY = window.scrollY || document.documentElement.scrollTop || 0
    if (Math.abs(currentY - savedScrollY) > 1) {
      restoreScrollPosition()
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  return () => {
    window.removeEventListener('scroll', onScroll)
  }
}

export function acquireBodyScrollLock(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return

  // Reference-count scroll locks so stacked overlays restore scroll safely
  if (lockCount === 0) {
    const docEl = document.documentElement
    const body = document.body

    savedScrollY = window.scrollY || docEl.scrollTop || 0
    lockedLocationKey = getLocationKey()
    const scrollbarWidth = Math.max(0, window.innerWidth - docEl.clientWidth)
    // Read computed padding BEFORE mutating styles to avoid write-then-read forced relayout
    const computedPadding =
      scrollbarWidth > 0
        ? Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0
        : 0

    savedHtmlOverflow = docEl.style.overflow
    savedHtmlOverscroll = docEl.style.overscrollBehavior
    savedBodyPaddingRight = body.style.paddingRight

    docEl.classList.add('pm-scroll-locked')
    docEl.style.overflow = 'hidden'
    docEl.style.overscrollBehavior = 'none'

    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${computedPadding + scrollbarWidth}px`
      docEl.style.setProperty('--pm-scrollbar-comp', `${scrollbarWidth}px`)
    }

    // Pause Lenis after adding pm-scroll-locked so overflow: hidden !important overrides .lenis-stopped
    pauseSmoothScroll()
    cleanupTouchListeners = attachTouchScrollGuard()
    cleanupScrollGuard = attachScrollPositionGuard()
  }
  lockCount += 1
}

export function releaseBodyScrollLock(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined' || lockCount === 0) return

  lockCount = Math.max(0, lockCount - 1)
  if (lockCount === 0) {
    cleanupTouchListeners?.()
    cleanupTouchListeners = null
    cleanupScrollGuard?.()
    cleanupScrollGuard = null

    const docEl = document.documentElement
    const body = document.body

    // Resume Lenis before removing pm-scroll-locked so .lenis-stopped (overflow: clip) never flashes on html
    resumeSmoothScroll()

    docEl.classList.remove('pm-scroll-locked')
    docEl.style.removeProperty('--pm-scrollbar-comp')
    docEl.style.overflow = savedHtmlOverflow
    docEl.style.overscrollBehavior = savedHtmlOverscroll
    body.style.paddingRight = savedBodyPaddingRight

    const currentY = window.scrollY || docEl.scrollTop || 0
    if (getLocationKey() === lockedLocationKey && Math.abs(currentY - savedScrollY) > 1) {
      restoreScrollPosition()
    }

    syncSmoothScrollPosition()
  }
}

export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked || typeof document === 'undefined' || typeof window === 'undefined') return
    acquireBodyScrollLock()
    return () => {
      releaseBodyScrollLock()
    }
  }, [locked])
}
