import { Link, useRouterState } from '@tanstack/react-router'
import { Heart, MapPin, ShoppingCart } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import {
  useCartCount,
  useCartSubtotal,
  useDeliveryDistrict,
  useWishlistCount,
} from '~/hooks/useShopStore'
import { formatDram } from '~/utils/format'

const ACTIVE_HEADER_LINK_CLASS =
  'inline-flex flex-col items-center justify-center gap-0.5 text-[#0E9F5A] transition-colors'

export function HeaderLocationButton({ variant }: { variant: 'mobile' | 'desktop' }) {
  const storedDistrict = useDeliveryDistrict()
  const { contact } = useStoreConfig()
  const deliveryDistrict = storedDistrict || contact?.defaultDeliveryDistrict || 'Ք․ Արթիկ'

  if (variant === 'mobile') {
    return (
      <Link
        to="/delivery"
        title={`Առաքման տարածք՝ ${deliveryDistrict}`}
        aria-label={`Առաքման տարածք և պայմաններ՝ ${deliveryDistrict}`}
        className="inline-flex max-w-[145px] items-center gap-1 rounded-full border border-[#E5E8EC] bg-[#F6F9FB] px-2.5 py-1 text-[11px] font-medium text-[#1A2433] transition-colors hover:border-[#10B468] hover:text-[#0E9F5A] min-[340px]:max-w-[165px]"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#10B468]" />
        <span className="truncate">{deliveryDistrict}</span>
      </Link>
    )
  }

  return (
    <Link
      to="/delivery"
      title={`Առաքման տարածք՝ ${deliveryDistrict}`}
      aria-label={`Առաքման տարածք և պայմաններ՝ ${deliveryDistrict}`}
      className="group inline-flex flex-col items-center justify-center gap-1 text-[#1A2433] transition-colors hover:text-[#0E9F5A]"
    >
      <MapPin className="h-[22px] w-[22px] shrink-0 stroke-[1.7] text-[#10B468]" />
      <span className="hidden max-w-[110px] truncate text-[11px] font-normal leading-none text-[#1A2433] group-hover:text-[#0E9F5A] sm:inline">
        {deliveryDistrict}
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
          isActive ? 'text-[#0E9F5A]' : 'text-[#1A2433] hover:text-[#0E9F5A]'
        }`}
      >
        <span className="sr-only">Նախընտրածներ՝ </span>
        <Heart
          aria-hidden="true"
          className={`h-4 w-4 stroke-[1.7] ${
            wishlistCount > 0 ? 'fill-rose-500 text-rose-500' : 'text-[#10B468]'
          }`}
        />
        <span
          className={`flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
            wishlistCount > 0 ? 'bg-[#10B468] text-white' : 'bg-[#E6FCF1] text-[#0E9F5A]'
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
        isActive ? ACTIVE_HEADER_LINK_CLASS : 'text-[#1A2433] hover:text-[#0E9F5A]'
      }`}
    >
      <span className="sr-only">Նախընտրածներ՝ </span>
      <span className="relative">
        <Heart
          aria-hidden="true"
          className={`h-[22px] w-[22px] stroke-[1.7] ${
            wishlistCount > 0 ? 'fill-rose-500 text-rose-500' : 'text-[#10B468]'
          }`}
        />
        <span
          className={`absolute -right-2 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none ${
            wishlistCount > 0
              ? 'bg-[#10B468] text-white'
              : 'bg-[#10B468]/15 text-[#0E9F5A]'
          }`}
        >
          {wishlistCount}
        </span>
      </span>
      <span className="text-[11px] font-normal leading-none">Նախընտրածներ</span>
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
        <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#10B468] px-1 text-[10px] font-bold text-white">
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
        isActive ? ACTIVE_HEADER_LINK_CLASS : 'text-[#1A2433] hover:text-[#0E9F5A]'
      }`}
    >
      <span className="sr-only">Զամբյուղ՝ </span>
      <span className="relative">
        <ShoppingCart aria-hidden="true" className="h-[22px] w-[22px] stroke-[1.7] text-[#10B468]" />
        <span className="absolute -right-2.5 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#10B468] px-1 text-[10px] font-bold leading-none text-white">
          {cartCount}
        </span>
      </span>
      <span className="whitespace-nowrap text-[11px] font-normal leading-none">
        {cartCount > 0 ? formatDram(cartSubtotal) : 'Զամբյուղ'}
      </span>
    </Link>
  )
}
