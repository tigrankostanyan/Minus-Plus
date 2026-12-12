import { useEffect, useRef, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { BadgePercent, Flame } from 'lucide-react'
import type { Category } from '~/types/shop'
import { CategoryMegaMenu } from './CategoryMegaMenu'
import { StickyNavActions } from './StickyNavActions'

type NavKey = 'home' | 'shop' | 'deals' | 'popular' | 'about' | 'delivery'

interface IndicatorState {
  left: number
  top: number
  width: number
  height: number
  visible: boolean
  measured: boolean
  animate: boolean
}

export function CategoryNavBar({ categories }: { categories: Category[] }) {
  const activeNavKey = useRouterState({
    select: (s): NavKey | null => {
      const { pathname, search } = s.location
      if (pathname === '/') return 'home'
      if (pathname === '/shop') {
        const searchObj = search as { tab?: string; category?: string } | undefined
        const cat = typeof searchObj?.category === 'string' ? searchObj.category : undefined
        const tab = typeof searchObj?.tab === 'string' ? searchObj.tab : undefined
        if (tab === 'deals' && !cat) return 'deals'
        if (tab === 'popular' && !cat) return 'popular'
        return 'shop'
      }
      if (pathname.startsWith('/product/')) return 'shop'
      if (pathname === '/about') return 'about'
      if (pathname === '/delivery') return 'delivery'
      return null
    },
  })

  const navListRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Partial<Record<NavKey, HTMLAnchorElement | null>>>({})
  const wasVisibleRef = useRef(false)
  const [indicator, setIndicator] = useState<IndicatorState>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
    measured: false,
    animate: false,
  })

  useEffect(() => {
    let cancelled = false
    let pendingRafId: number | null = null
    let pendingAnimate = false

    const updateIndicator = (allowAnimate: boolean) => {
      if (cancelled) return
      if (!activeNavKey) {
        wasVisibleRef.current = false
        setIndicator((prev) =>
          prev.visible ? { ...prev, visible: false, animate: false } : prev,
        )
        return
      }

      const el = itemRefs.current[activeNavKey]
      const container = navListRef.current
      if (!el || !container) return

      const nextWidth = el.offsetWidth
      if (nextWidth === 0) return

      const shouldAnimate = allowAnimate && wasVisibleRef.current
      wasVisibleRef.current = true

      const nextLeft = el.offsetLeft
      const nextTop = el.offsetTop
      const nextHeight = el.offsetHeight

      // Read container scroll metrics before any state/DOM writes to avoid forced reflow.
      const viewLeft = shouldAnimate ? container.scrollLeft : 0
      const viewWidth = shouldAnimate ? container.clientWidth : 0

      setIndicator((prev) => {
        if (
          prev.left === nextLeft &&
          prev.top === nextTop &&
          prev.width === nextWidth &&
          prev.height === nextHeight &&
          prev.visible === true &&
          prev.measured === true
        ) {
          return prev
        }
        return {
          left: nextLeft,
          top: nextTop,
          width: nextWidth,
          height: nextHeight,
          visible: true,
          measured: true,
          animate: shouldAnimate,
        }
      })

      if (shouldAnimate && viewWidth > 0) {
        const elRight = nextLeft + nextWidth
        const viewRight = viewLeft + viewWidth
        if (nextLeft < viewLeft + 12) {
          container.scrollTo({ left: Math.max(0, nextLeft - 12), behavior: 'smooth' })
        } else if (elRight > viewRight - 28) {
          container.scrollTo({
            left: Math.max(0, elRight - viewWidth + 28),
            behavior: 'smooth',
          })
        }
      }
    }

    const scheduleUpdate = (allowAnimate: boolean) => {
      if (cancelled) return
      if (allowAnimate) pendingAnimate = true
      if (pendingRafId !== null) return
      pendingRafId = requestAnimationFrame(() => {
        pendingRafId = null
        const animate = pendingAnimate
        pendingAnimate = false
        updateIndicator(animate)
      })
    }

    scheduleUpdate(true)

    const container = navListRef.current
    const observer =
      container && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => scheduleUpdate(false))
        : null
    if (container && observer) {
      observer.observe(container)
    }

    document.fonts?.ready.then(() => {
      if (!cancelled) scheduleUpdate(false)
    })

    return () => {
      cancelled = true
      if (pendingRafId !== null) cancelAnimationFrame(pendingRafId)
      observer?.disconnect()
    }
  }, [activeNavKey])

  const getNavLinkClass = (active: boolean) =>
    `relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 transition-colors duration-200 ${
      active
        ? indicator.measured
          ? 'border-transparent text-[#0E9F5A]'
          : 'border-[#BCE3C9] bg-[#DEF9EC] text-[#0E9F5A]'
        : 'border-transparent text-[#253D4E] hover:bg-[#F3FBF7] hover:text-[#0E9F5A]'
    }`

  const isHome = activeNavKey === 'home'
  const isShopGeneral = activeNavKey === 'shop'
  const isDeals = activeNavKey === 'deals'
  const isPopular = activeNavKey === 'popular'
  const isAbout = activeNavKey === 'about'
  const isDelivery = activeNavKey === 'delivery'

  return (
    <nav
      aria-label="Հիմնական նավիգացիա"
      className="sticky top-0 z-30 hidden border-b border-[#ECECEC] bg-white/[0.97] shadow-[0_1px_6px_rgba(37,61,78,0.03)] min-[576px]:block"
    >
      <div className="container-pm flex h-13 sm:h-14 items-center justify-between gap-2 sm:gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-3 md:gap-5">
          <CategoryMegaMenu categories={categories} />

          <div className="relative hidden min-w-0 flex-1 min-[576px]:block">
            <div
              ref={navListRef}
              className="relative flex items-center gap-1 overflow-x-auto whitespace-nowrap py-1 pr-6 text-xs font-semibold text-[#253D4E] md:gap-1.5 md:text-sm lg:gap-2"
            >
              <span
                aria-hidden="true"
                style={{
                  transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
                  width: `${indicator.width}px`,
                  height: `${indicator.height}px`,
                  opacity: indicator.visible ? 1 : 0,
                }}
                className={`pointer-events-none absolute left-0 top-0 rounded-xl border border-[#BCE3C9] bg-[#DEF9EC] will-change-transform motion-reduce:transition-none ${
                  indicator.animate
                    ? 'transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                    : 'transition-opacity duration-200'
                }`}
              />
              <Link
                ref={(el) => {
                  itemRefs.current.home = el
                }}
                to="/"
                aria-current={isHome ? 'page' : undefined}
                className={getNavLinkClass(isHome)}
              >
                Գլխավոր
              </Link>
              <Link
                ref={(el) => {
                  itemRefs.current.shop = el
                }}
                to="/shop"
                aria-current={isShopGeneral ? 'page' : undefined}
                className={getNavLinkClass(isShopGeneral)}
              >
                Խանութ
              </Link>
              <Link
                ref={(el) => {
                  itemRefs.current.deals = el
                }}
                to="/shop"
                search={{ tab: 'deals' }}
                aria-current={isDeals ? 'page' : undefined}
                className={getNavLinkClass(isDeals)}
              >
                <BadgePercent className="h-4 w-4 text-[#0E9F5A]" />
                Զեղչեր և ակցիաներ
              </Link>
              <Link
                ref={(el) => {
                  itemRefs.current.popular = el
                }}
                to="/shop"
                search={{ tab: 'popular' }}
                aria-current={isPopular ? 'page' : undefined}
                className={getNavLinkClass(isPopular)}
              >
                <Flame className="h-4 w-4 text-[#0E9F5A]" />
                Թոփ ապրանքներ
              </Link>
              <Link
                ref={(el) => {
                  itemRefs.current.about = el
                }}
                to="/about"
                aria-current={isAbout ? 'page' : undefined}
                className={getNavLinkClass(isAbout)}
              >
                Մեր մասին
              </Link>
              <Link
                ref={(el) => {
                  itemRefs.current.delivery = el
                }}
                to="/delivery"
                aria-current={isDelivery ? 'page' : undefined}
                className={getNavLinkClass(isDelivery)}
              >
                Առաքում
              </Link>
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-20 w-8 bg-gradient-to-l from-white/95 to-transparent"
            />
          </div>
        </div>

        <StickyNavActions />
      </div>
    </nav>
  )
}
