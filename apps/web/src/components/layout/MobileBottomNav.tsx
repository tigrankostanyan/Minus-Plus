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

function MobileCartBadge() {
  const cartCount = useCartCount()
  if (cartCount <= 0) return null
  return (
    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1B7A4E] px-1 text-[9px] font-extrabold text-white ring-2 ring-white">
      {cartCount}
    </span>
  )
}

function MobileWishlistIcon({ isActive }: { isActive: boolean }) {
  const wishlistCount = useWishlistCount()

  return (
    <>
      <Heart
        className={`h-5 w-5 ${
          isActive
            ? 'fill-[#3BB77E]/15 text-[#18754B]'
            : wishlistCount > 0
              ? 'fill-rose-500 text-rose-500'
              : ''
        }`}
      />
      {wishlistCount > 0 && (
        <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white ring-2 ring-white">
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

  return (
    <nav
      aria-label="Մոբայլ նավիգացիա"
      aria-hidden={keyboardOpen || undefined}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 pt-2 min-[576px]:hidden"
    >
      <div
        className={`relative w-full rounded-t-[20px] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-6px_rgba(37,61,78,0.12)] transition-[transform,opacity,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          keyboardOpen
            ? 'pointer-events-none invisible translate-y-[120%] opacity-0'
            : 'pointer-events-auto visible translate-y-0 opacity-100'
        }`}
      >
        <MobileNavWaveBackdrop activeIndex={displayIndex} />

        <div className="relative z-10 grid h-14 grid-cols-5 items-center px-3.5">
          <button
            type="button"
            onMouseEnter={() => preloadRoute('/')}
            onTouchStart={() => preloadRoute('/')}
            onClick={() => triggerRouteNavigation(0, '/')}
            aria-label="Գլխավոր"
            aria-current={displayIndex === 0 ? 'page' : undefined}
            className="relative flex h-full w-full items-center justify-center pt-2"
          >
            <span
              className={`inline-flex transition-colors duration-200 ${
                displayIndex === 0
                  ? 'text-[#18754B]'
                  : 'text-[#253D4E]/75 hover:text-[#18754B]'
              }`}
            >
              <Home className="h-5 w-5" />
            </span>
          </button>

          <button
            type="button"
            onMouseEnter={() => preloadRoute('/shop')}
            onTouchStart={() => preloadRoute('/shop')}
            onClick={() => triggerRouteNavigation(1, '/shop')}
            aria-label="Խանութ և բաժիններ"
            aria-current={displayIndex === 1 ? 'page' : undefined}
            className="relative flex h-full w-full items-center justify-center pt-2"
          >
            <span
              className={`inline-flex transition-colors duration-200 ${
                displayIndex === 1
                  ? 'text-[#18754B]'
                  : 'text-[#253D4E]/75 hover:text-[#18754B]'
              }`}
            >
              <LayoutGrid className="h-5 w-5" />
            </span>
          </button>

          <button
            type="button"
            onMouseEnter={() => preloadRoute('/cart')}
            onTouchStart={() => preloadRoute('/cart')}
            onClick={() => triggerRouteNavigation(2, '/cart')}
            aria-label="Զամբյուղ"
            aria-current={displayIndex === 2 ? 'page' : undefined}
            className="relative flex h-full w-full items-center justify-center pt-2"
          >
            <span
              className={`relative inline-flex transition-colors duration-200 ${
                displayIndex === 2
                  ? 'text-[#18754B]'
                  : 'text-[#253D4E]/75 hover:text-[#18754B]'
              }`}
            >
              <ShoppingCart className="h-5 w-5" />
              <MobileCartBadge />
            </span>
          </button>

          <button
            type="button"
            onMouseEnter={() => preloadRoute('/wishlist')}
            onTouchStart={() => preloadRoute('/wishlist')}
            onClick={() => triggerRouteNavigation(3, '/wishlist')}
            aria-label="Նախընտրածներ"
            aria-current={displayIndex === 3 ? 'page' : undefined}
            className="relative flex h-full w-full items-center justify-center pt-2"
          >
            <span
              className={`relative inline-flex transition-colors duration-200 ${
                displayIndex === 3
                  ? 'text-[#18754B]'
                  : 'text-[#253D4E]/75 hover:text-[#18754B]'
              }`}
            >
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
            className="relative flex h-full w-full items-center justify-center pt-2"
          >
            <span
              className={`relative inline-flex transition-colors duration-200 ${
                displayIndex === 4
                  ? 'text-[#18754B]'
                  : 'text-[#253D4E]/75 hover:text-[#18754B]'
              }`}
            >
              <Info className="h-5 w-5" />
            </span>
          </button>
        </div>
      </div>
    </nav>
  )
}
