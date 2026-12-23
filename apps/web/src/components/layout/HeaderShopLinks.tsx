import { Link, useRouterState } from '@tanstack/react-router'
import { Heart, MapPin, ShoppingCart } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { useCartCount, useCartSubtotal, useWishlistCount } from '~/hooks/useShopStore'
import { formatDram } from '~/utils/format'

const ACTIVE_HEADER_LINK_CLASS =
  'inline-flex flex-col items-center justify-center gap-0.5 text-white transition-colors'

export function HeaderLocationButton({ variant }: { variant: 'mobile' | 'desktop' }) {
  const { contact } = useStoreConfig()
  const storeAddress = contact?.address?.trim() || contact?.defaultDeliveryDistrict || 'Ք․ Արթիկ'

  if (variant === 'mobile') {
    return (
      <Link
        to="/contact"
        title={`Մեր խանութի հասցեն՝ ${storeAddress}`}
        aria-label={`Մեր խանութի հասցեն՝ ${storeAddress}`}
        className="inline-flex h-[34px] items-center gap-1.5 rounded-[10px] bg-white/14 px-3 text-[11px] font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/22 active:scale-95"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-white" />
        <span>Հասցե</span>
      </Link>
    )
  }

  return (
    <Link
      to="/contact"
      title={`Մեր խանութի հասցեն՝ ${storeAddress}`}
      aria-label={`Մեր խանութի հասցեն և քարտեզը՝ ${storeAddress}`}
      className="group inline-flex flex-col items-center justify-center gap-1 text-white/90 transition-colors hover:text-white"
    >
      <MapPin className="h-[22px] w-[22px] shrink-0 stroke-[1.8] text-white" />
      <span className="hidden text-[11px] font-medium leading-none text-white/95 group-hover:text-white sm:inline">
        Հասցե
      </span>
    </Link>
  )
}

export function HeaderWishlistLink({ compact = false }: { compact?: boolean }) {
  const wishlistCount = useWishlistCount()
  const isActive = useRouterState({ select: (s) => s.location.pathname === '/wishlist' })

  if (compact) {
    return (
      <Link
        to="/wishlist"
        aria-current={isActive ? 'page' : undefined}
        className={`relative inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs transition-colors ${
          isActive ? 'text-rose-600' : 'text-[#1A2433] hover:text-rose-600'
        }`}
      >
        <span className="sr-only">Նախընտրածներ՝ </span>
        <Heart
          aria-hidden="true"
          className={`h-4 w-4 stroke-[1.7] ${
            wishlistCount > 0 ? 'fill-rose-500 text-rose-500' : 'text-rose-500'
          }`}
        />
        <span
          className={`flex h-4.5 min-w-4.5 items-center justify-center rounded-[5px] px-1 text-[10px] font-bold ${
            wishlistCount > 0 ? 'bg-rose-500 text-white' : 'bg-rose-50 text-rose-600'
          }`}
        >
          {wishlistCount}
        </span>
      </Link>
    )
  }

  return (
    <Link
      to="/wishlist"
      aria-current={isActive ? 'page' : undefined}
      className={`group relative inline-flex flex-col items-center justify-center gap-1 transition-colors ${
        isActive
          ? 'text-white'
          : 'text-white/90 hover:text-white'
      }`}
    >
      <span className="sr-only">Նախընտրածներ՝ </span>
      <span className="relative">
        <Heart
          aria-hidden="true"
          className={`h-[22px] w-[22px] stroke-[1.8] transition-colors ${
            wishlistCount > 0
              ? 'fill-[#FF4D6D] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.18)]'
              : 'text-white'
          }`}
        />
        <span
          className={`absolute -right-2 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-[5px] bg-white px-1 text-[10px] font-extrabold leading-none shadow-[0_1px_2px_rgba(0,0,0,0.08)] ${
            wishlistCount > 0 ? 'text-rose-500' : 'text-[#0E9F5A]'
          }`}
        >
          {wishlistCount}
        </span>
      </span>
      <span className="text-[11px] font-medium leading-none">Նախընտրածներ</span>
    </Link>
  )
}

export function HeaderCartLink({ compact = false }: { compact?: boolean }) {
  const cartCount = useCartCount()
  const cartSubtotal = useCartSubtotal()
  const isActive = useRouterState({ select: (s) => s.location.pathname === '/cart' })

  if (compact) {
    return (
      <Link
        to="/cart"
        aria-current={isActive ? 'page' : undefined}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors ${
          isActive ? 'text-[#0E9F5A]' : 'text-[#1A2433] hover:text-[#0E9F5A]'
        }`}
      >
        <span className="sr-only">Զամբյուղ՝ </span>
        <ShoppingCart aria-hidden="true" className="h-4 w-4 stroke-[1.8] text-[#10B468]" />
        <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-[5px] bg-[#10B468] px-1 text-[10px] font-bold text-white">
          {cartCount}
        </span>
        <span className="hidden whitespace-nowrap font-semibold text-[#1A2433] sm:inline">
          {formatDram(cartSubtotal)}
        </span>
      </Link>
    )
  }

  return (
    <Link
      to="/cart"
      aria-current={isActive ? 'page' : undefined}
      title={`Զամբյուղ՝ ${formatDram(cartSubtotal)}`}
      className={`group relative inline-flex flex-col items-center justify-center gap-1 transition-colors ${
        isActive ? ACTIVE_HEADER_LINK_CLASS : 'text-white/90 hover:text-white'
      }`}
    >
      <span className="sr-only">Զամբյուղ՝ </span>
      <span className="relative">
        <ShoppingCart aria-hidden="true" className="h-[22px] w-[22px] stroke-[1.8] text-white" />
        <span className="absolute -right-2.5 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-[5px] bg-white px-1 text-[10px] font-extrabold leading-none text-[#0E9F5A] shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
          {cartCount}
        </span>
      </span>
      <span className="whitespace-nowrap text-[11px] font-medium leading-none">
        {cartCount > 0 ? formatDram(cartSubtotal) : 'Զամբյուղ'}
      </span>
    </Link>
  )
}
