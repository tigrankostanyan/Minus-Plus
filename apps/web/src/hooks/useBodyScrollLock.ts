import { useEffect } from 'react'
import {
  pauseSmoothScroll,
  resumeSmoothScroll,
  syncSmoothScrollPosition,
} from '~/lib/smoothScroll'

let lockCount = 0
let savedScrollY = 0
let lockedPathname = ''
let savedHtmlOverflow = ''
let savedHtmlOverscroll = ''
let savedBodyOverflow = ''
let savedBodyOverscroll = ''
let savedBodyPosition = ''
let savedBodyTop = ''
let savedBodyLeft = ''
let savedBodyRight = ''
let savedBodyWidth = ''
let savedBodyPaddingRight = ''
let cleanupTouchListeners: (() => void) | null = null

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

export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked || typeof document === 'undefined' || typeof window === 'undefined') return

    // Reference-count scroll locks so stacked overlays restore scroll safely
    if (lockCount === 0) {
      const docEl = document.documentElement
      const body = document.body

      savedScrollY = window.scrollY || docEl.scrollTop || 0
      lockedPathname = window.location.pathname
      const scrollbarWidth = Math.max(0, window.innerWidth - docEl.clientWidth)
      // Read computed padding BEFORE mutating styles to avoid write-then-read forced relayout
      const computedPadding =
        scrollbarWidth > 0
          ? Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0
          : 0

      savedHtmlOverflow = docEl.style.overflow
      savedHtmlOverscroll = docEl.style.overscrollBehavior
      savedBodyOverflow = body.style.overflow
      savedBodyOverscroll = body.style.overscrollBehavior
      savedBodyPosition = body.style.position
      savedBodyTop = body.style.top
      savedBodyLeft = body.style.left
      savedBodyRight = body.style.right
      savedBodyWidth = body.style.width
      savedBodyPaddingRight = body.style.paddingRight

      docEl.classList.add('pm-scroll-locked')
      docEl.style.overflow = 'hidden'
      docEl.style.overscrollBehavior = 'none'

      body.style.overflow = 'hidden'
      body.style.overscrollBehavior = 'none'
      body.style.position = 'fixed'
      body.style.top = `-${savedScrollY}px`
      body.style.left = '0'
      body.style.right = '0'
      body.style.width = '100%'

      if (scrollbarWidth > 0) {
        body.style.paddingRight = `${computedPadding + scrollbarWidth}px`
        docEl.style.setProperty('--pm-scrollbar-comp', `${scrollbarWidth}px`)
      }

      pauseSmoothScroll()
      cleanupTouchListeners = attachTouchScrollGuard()
    }
    lockCount += 1

    return () => {
      lockCount = Math.max(0, lockCount - 1)
      if (lockCount === 0) {
        cleanupTouchListeners?.()
        cleanupTouchListeners = null

        const docEl = document.documentElement
        const body = document.body

        docEl.classList.remove('pm-scroll-locked')
        docEl.style.removeProperty('--pm-scrollbar-comp')
        docEl.style.overflow = savedHtmlOverflow
        docEl.style.overscrollBehavior = savedHtmlOverscroll

        body.style.overflow = savedBodyOverflow
        body.style.overscrollBehavior = savedBodyOverscroll
        body.style.position = savedBodyPosition
        body.style.top = savedBodyTop
        body.style.left = savedBodyLeft
        body.style.right = savedBodyRight
        body.style.width = savedBodyWidth
        body.style.paddingRight = savedBodyPaddingRight

        if (window.location.pathname === lockedPathname) {
          try {
            window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' as ScrollBehavior })
          } catch {
            window.scrollTo(0, savedScrollY)
          }
        }

        resumeSmoothScroll()
        syncSmoothScrollPosition()
      }
    }
  }, [locked])
}
