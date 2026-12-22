import { startTransition, useEffect, useState } from 'react'
import { useNavigate, useRouter, useRouterState } from '@tanstack/react-router'
import { Heart, Home, Info, LayoutGrid, ShoppingCart } from 'lucide-react'
import { useCartCount, useWishlistCount } from '~/hooks/useShopStore'
import { closeInfoModal, useInfoModalTab } from '~/store/infoModalStore'
import { MobileNavWaveBackdrop } from './MobileNavWaveBackdrop'

type NavRoutePath = '/' | '/shop' | '/cart' | '/wishlist' | '/about' | '/delivery'

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
])

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target.tagName === 'TEXTAREA') return true
  if (target.tagName === 'INPUT') {
    const type = (target as HTMLInputElement).type?.toLowerCase() || 'text'
    return !NON_TEXT_INPUT_TYPES.has(type)
  }
  return false
}

function useMobileKeyboardOpen(): boolean {
  const [keyboardOpen, setKeyboardOpen] = useState(false)

  useEffect(() => {
    let blurTimer: number | null = null
    let viewportShrunk = false

    const clearBlurTimer = () => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer)
        blurTimer = null
      }
    }

    const handleFocusIn = (e: FocusEvent) => {
      if (!isEditableElement(e.target)) return
      clearBlurTimer()
      setKeyboardOpen(true)
    }

    const handleFocusOut = () => {
      clearBlurTimer()
      blurTimer = window.setTimeout(() => {
        blurTimer = null
        if (isEditableElement(document.activeElement)) return
        const vv = window.visualViewport
        if (vv && vv.scale <= 1.05 && window.innerHeight - vv.height > 150) {
          return
        }
        viewportShrunk = false
        setKeyboardOpen(false)
      }, 80)
    }

    const handleViewportResize = () => {
      const vv = window.visualViewport
      if (!vv || vv.scale > 1.05) return
      const heightDiff = window.innerHeight - vv.height
      if (heightDiff > 150) {
        viewportShrunk = true
        setKeyboardOpen(true)
      } else if (viewportShrunk && heightDiff < 120) {
        viewportShrunk = false
        setKeyboardOpen(false)
      }
    }

    const mobileQuery = window.matchMedia('(max-width: 575.98px)')
    let attached = false

    const attach = () => {
      if (attached) return
      attached = true
      document.addEventListener('focusin', handleFocusIn, true)
      document.addEventListener('focusout', handleFocusOut, true)
      window.visualViewport?.addEventListener('resize', handleViewportResize)
    }

    const detach = () => {
      if (!attached) return
      attached = false
      clearBlurTimer()
      document.removeEventListener('focusin', handleFocusIn, true)
      document.removeEventListener('focusout', handleFocusOut, true)
      window.visualViewport?.removeEventListener('resize', handleViewportResize)
      viewportShrunk = false
      setKeyboardOpen(false)
    }

    const handleMediaChange = () => {
      if (mobileQuery.matches) attach()
      else detach()
    }

    if (mobileQuery.matches) attach()
    mobileQuery.addEventListener('change', handleMediaChange)

    return () => {
      mobileQuery.removeEventListener('change', handleMediaChange)
      detach()
    }
  }, [])

  return keyboardOpen
}

function MobileCartBadge({ isActive }: { isActive: boolean }) {
  const cartCount = useCartCount()
  if (cartCount <= 0) return null
  return (
    <span
      className={`absolute flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-extrabold text-white ring-2 ring-white transition-all duration-300 ${
        isActive
          ? '-right-1 -top-1 bg-[#253D4E]'
          : 'right-0.5 top-0.5 bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468]'
      }`}
    >
      {cartCount}
    </span>
  )
}

function MobileWishlistIcon({ isActive }: { isActive: boolean }) {
  const wishlistCount = useWishlistCount()

  return (
    <>
      <Heart
        className={`h-[19px] w-[19px] ${
          isActive
            ? 'fill-white/25 text-white'
            : wishlistCount > 0
              ? 'fill-rose-500 text-rose-500'
              : ''
        }`}
      />
      {wishlistCount > 0 && (
        <span
          className={`absolute flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white ring-2 ring-white transition-all duration-300 ${
            isActive ? '-right-1 -top-1' : 'right-0.5 top-0.5'
          }`}
        >
          {wishlistCount}
        </span>
      )}
    </>
  )
}

export function MobileBottomNav() {
  const router = useRouter()
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const activeInfoTab = useInfoModalTab()
  const [optimisticIndex, setOptimisticIndex] = useState<number | null>(null)
  const keyboardOpen = useMobileKeyboardOpen()

  let routeIndex = 0
  if (activeInfoTab !== null || pathname === '/about' || pathname === '/delivery') {
    routeIndex = 4
  } else if (pathname === '/wishlist') {
    routeIndex = 3
  } else if (pathname === '/cart') {
    routeIndex = 2
  } else if (pathname.startsWith('/shop') || pathname.startsWith('/product')) {
    routeIndex = 1
  }

  useEffect(() => {
    if (optimisticIndex === null) return
    if (routeIndex === optimisticIndex) {
      setOptimisticIndex(null)
      return
    }
    const timer = window.setTimeout(() => {
      setOptimisticIndex(null)
    }, 600)
    return () => window.clearTimeout(timer)
  }, [optimisticIndex, routeIndex])

  const displayIndex = optimisticIndex ?? routeIndex

  const preloadRoute = (to: NavRoutePath) => {
    if (pathname !== to) {
      void router.preloadRoute({ to })
    }
  }

  const triggerRouteNavigation = (index: number, to: NavRoutePath) => {
    if (index !== displayIndex) {
      setOptimisticIndex(index)
    }
    closeInfoModal()
    if (pathname !== to) {
      requestAnimationFrame(() => {
        startTransition(() => {
          void navigate({ to })
        })
      })
    }
  }

  const triggerInfoOpen = () => {
    triggerRouteNavigation(4, '/about')
  }

  const iconBubbleClass = (isActive: boolean) =>
    `relative inline-flex h-[38px] w-[38px] items-center justify-center rounded-[10px] transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
      isActive
        ? '-translate-y-[21px] bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] text-white shadow-[0_6px_16px_-2px_rgba(27,122,78,0.45)]'
        : 'translate-y-0 bg-transparent text-[#253D4E]/75 hover:text-[#0E9F5A]'
    }`

  return (
    <nav
      aria-label="Մոբայլ նավիգացիա"
      aria-hidden={keyboardOpen || undefined}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 pt-6 min-[576px]:hidden"
    >
      <div
        className={`relative w-full pb-[env(safe-area-inset-bottom)] transition-[transform,opacity,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          keyboardOpen
            ? 'pointer-events-none invisible translate-y-[120%] opacity-0'
            : 'pointer-events-auto visible translate-y-0 opacity-100'
        }`}
      >
        <MobileNavWaveBackdrop activeIndex={displayIndex} />

        <div className="relative z-10 grid h-12 grid-cols-5 items-center px-4">
          <button
            type="button"
            onMouseEnter={() => preloadRoute('/')}
            onTouchStart={() => preloadRoute('/')}
            onClick={() => triggerRouteNavigation(0, '/')}
            aria-label="Գլխավոր"
            aria-current={displayIndex === 0 ? 'page' : undefined}
            className="relative flex h-full w-full items-center justify-center"
          >
            <span className={iconBubbleClass(displayIndex === 0)}>
              <Home className="h-[19px] w-[19px]" />
            </span>
          </button>

          <button
            type="button"
            onMouseEnter={() => preloadRoute('/shop')}
            onTouchStart={() => preloadRoute('/shop')}
            onClick={() => triggerRouteNavigation(1, '/shop')}
            aria-label="Խանութ և բաժիններ"
            aria-current={displayIndex === 1 ? 'page' : undefined}
            className="relative flex h-full w-full items-center justify-center"
          >
            <span className={iconBubbleClass(displayIndex === 1)}>
              <LayoutGrid className="h-[19px] w-[19px]" />
            </span>
          </button>

          <button
            type="button"
            onMouseEnter={() => preloadRoute('/cart')}
            onTouchStart={() => preloadRoute('/cart')}
            onClick={() => triggerRouteNavigation(2, '/cart')}
            aria-current={displayIndex === 2 ? 'page' : undefined}
            className="relative flex h-full w-full items-center justify-center"
          >
            <span className="sr-only">Զամբյուղ </span>
            <span className={iconBubbleClass(displayIndex === 2)}>
              <ShoppingCart aria-hidden="true" className="h-[19px] w-[19px]" />
              <MobileCartBadge isActive={displayIndex === 2} />
            </span>
          </button>

          <button
            type="button"
            onMouseEnter={() => preloadRoute('/wishlist')}
            onTouchStart={() => preloadRoute('/wishlist')}
            onClick={() => triggerRouteNavigation(3, '/wishlist')}
            aria-current={displayIndex === 3 ? 'page' : undefined}
            className="relative flex h-full w-full items-center justify-center"
          >
            <span className="sr-only">Նախընտրածներ </span>
            <span className={iconBubbleClass(displayIndex === 3)}>
              <MobileWishlistIcon isActive={displayIndex === 3} />
            </span>
          </button>

          <button
            type="button"
            onMouseEnter={() => preloadRoute('/about')}
            onTouchStart={() => preloadRoute('/about')}
            onClick={triggerInfoOpen}
            aria-label="Մեր մասին և առաքում"
            aria-current={displayIndex === 4 ? 'page' : undefined}
            className="relative flex h-full w-full items-center justify-center"
          >
            <span className={iconBubbleClass(displayIndex === 4)}>
              <Info className="h-[19px] w-[19px]" />
            </span>
          </button>
        </div>
      </div>
    </nav>
  )
}
