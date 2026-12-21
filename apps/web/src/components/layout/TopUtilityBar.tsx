import { Link, useRouterState } from '@tanstack/react-router'
import { Phone } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { formatDram } from '~/utils/format'

export function TopUtilityBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const isAbout = pathname === '/about'
  const isDelivery = pathname === '/delivery'
  const isWishlist = pathname === '/wishlist'
  const { contact } = useStoreConfig()

  const phone = contact?.phone || ''
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined

  return (
    <div className="hidden border-b border-[#E8EDF2] bg-[#F6F9FB] text-xs text-[#45505E] md:block">
      <div className="container-pm flex h-[34px] items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            to="/about"
            aria-current={isAbout ? 'page' : undefined}
            className={`transition-colors ${isAbout ? 'font-semibold text-[#0E9F5A]' : 'hover:text-[#0E9F5A]'}`}
          >
            Մեր մասին
          </Link>
          <Link
            to="/delivery"
            aria-current={isDelivery ? 'page' : undefined}
            className={`transition-colors ${isDelivery ? 'font-semibold text-[#0E9F5A]' : 'hover:text-[#0E9F5A]'}`}
          >
            Առաքում
          </Link>
          <Link
            to="/wishlist"
            aria-current={isWishlist ? 'page' : undefined}
            className={`transition-colors ${isWishlist ? 'font-semibold text-[#0E9F5A]' : 'hover:text-[#0E9F5A]'}`}
          >
            Նախընտրածներ
          </Link>
        </div>

        <div className="flex items-center gap-4">
          {contact && contact.freeDeliveryThreshold > 0 && (
            <p className="hidden font-medium text-[#0E9F5A] lg:block">
              Անվճար առաքում՝ սկսած {formatDram(contact.freeDeliveryThreshold)}-ից
            </p>
          )}
          {phone && (
            <a
              href={telHref}
              className="group inline-flex items-center gap-1.5 font-medium text-[#1A2433] transition-colors hover:text-[#0E9F5A]"
            >
              <span className="sr-only">Զանգահարել — </span>
              <Phone aria-hidden="true" className="h-3.5 w-3.5 text-[#10B468]" />
              <span className="group-hover:underline">{phone}</span>
            </a>
          )}
          <span className="text-xs font-medium text-[#45505E]">AMD (֏)</span>
        </div>
      </div>
    </div>
  )
}
