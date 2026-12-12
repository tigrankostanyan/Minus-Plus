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
  'inline-flex items-center justify-center rounded-xl border border-[#1FD37F] bg-[#DEF9EC] font-semibold text-[#0E9F5A] shadow-xs ring-1 ring-[#1FD37F]/20 transition-all'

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
        className="inline-flex max-w-[145px] items-center gap-1 rounded-xl border border-[#DCEEE4] bg-[#F5FAF7] px-2.5 py-1.5 text-[11px] font-semibold text-[#0E9F5A] transition-colors hover:border-[#1FD37F] hover:bg-[#DEF9EC]/70 min-[340px]:max-w-[165px]"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0E9F5A]" />
        <span className="truncate">{deliveryDistrict}</span>
      </Link>
    )
  }

  return (
    <Link
      to="/delivery"
      title={`Առաքման տարածք՝ ${deliveryDistrict}`}
      aria-label={`Առաքման տարածք և պայմաններ՝ ${deliveryDistrict}`}
      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCEEE4] bg-[#F5FAF7] px-2.5 py-2 text-xs font-semibold text-[#0E9F5A] transition-colors hover:border-[#1FD37F] hover:bg-[#DEF9EC]/70 xl:px-3"
    >
      <MapPin className="h-4 w-4 shrink-0 text-[#0E9F5A]" />
      <span className="hidden max-w-[110px] truncate sm:inline lg:hidden xl:inline xl:max-w-[140px]">
        {deliveryDistrict}
      </span>
    </Link>
  )
}

export function HeaderWishlistLink({ compact = false }: { compact?: boolean }) {
  const wishlistCount = useWishlistCount()
  const isActive = useRouterState({ select: (s) => s.location.pathname === '/wishlist' })

  return (
    <Link
      to="/wishlist"
      aria-current={isActive ? 'page' : undefined}
      className={`${isActive ? ACTIVE_HEADER_LINK_CLASS : 'btn-milk'} ${
        compact
          ? 'gap-1 px-2 py-1 text-xs sm:gap-1.5 sm:px-2.5 sm:py-1.5'
          : 'inline-flex gap-2 px-3 py-2 text-xs'
      }`}
    >
      <span className="sr-only">Նախընտրածներ՝ </span>
      <Heart
        aria-hidden="true"
        className={`${compact ? 'h-3.5 w-3.5 sm:h-4 sm:w-4' : 'h-4 w-4'} ${
          wishlistCount > 0 ? 'fill-rose-500 text-rose-500' : 'text-[#0E9F5A]'
        }`}
      />
      <span
        className={`flex items-center justify-center rounded-full font-extrabold ${
          compact
            ? 'h-4.5 min-w-4.5 px-1 text-[10px] sm:h-5 sm:min-w-5'
            : 'h-5 min-w-5 px-1.5 text-[11px]'
        } ${
          wishlistCount > 0 ? 'bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] text-white' : 'bg-[#DEF9EC] text-[#0E9F5A]'
        }`}
      >
        {wishlistCount}
      </span>
    </Link>
  )
}

export function HeaderCartLink({ compact = false }: { compact?: boolean }) {
  const cartCount = useCartCount()
  const cartSubtotal = useCartSubtotal()
  const isActive = useRouterState({ select: (s) => s.location.pathname === '/cart' })

  return (
    <Link
      to="/cart"
      aria-current={isActive ? 'page' : undefined}
      className={`${isActive ? ACTIVE_HEADER_LINK_CLASS : 'btn-milk'} ${
        compact
          ? 'gap-1 px-2 py-1 text-xs sm:gap-1.5 sm:px-3 sm:py-1.5'
          : 'inline-flex gap-2 px-3.5 py-2 text-xs'
      }`}
    >
      <span className="sr-only">Զամբյուղ՝ </span>
      <ShoppingCart
        aria-hidden="true"
        className={compact ? 'h-3.5 w-3.5 text-[#0E9F5A] sm:h-4 sm:w-4' : 'h-4 w-4 text-[#0E9F5A]'}
      />
      <span
        className={`flex items-center justify-center rounded-full bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] font-extrabold text-white ${
          compact
            ? 'h-4.5 min-w-4.5 px-1 text-[10px] sm:h-5 sm:min-w-5 sm:px-1.5'
            : 'h-5 min-w-5 px-1.5 text-[11px]'
        }`}
      >
        {cartCount}
      </span>
      <span className="hidden whitespace-nowrap font-bold text-[#0E9F5A] sm:inline">
        {formatDram(cartSubtotal)}
      </span>
    </Link>
  )
}
