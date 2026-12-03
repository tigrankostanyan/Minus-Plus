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
    <div className="hidden border-b border-[#ECECEC] bg-white text-xs text-[#59656E] md:block">
      <div className="container-pm flex h-9 items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/about"
            aria-current={isAbout ? 'page' : undefined}
            className={`transition-colors ${isAbout ? 'font-bold text-[#18754B]' : 'hover:text-[#18754B]'}`}
          >
            Մեր մասին
          </Link>
          <span className="text-gray-300">|</span>
          <Link
            to="/delivery"
            aria-current={isDelivery ? 'page' : undefined}
            className={`transition-colors ${isDelivery ? 'font-bold text-[#18754B]' : 'hover:text-[#18754B]'}`}
          >
            Առաքում
          </Link>
          <span className="text-gray-300">|</span>
          <Link
            to="/wishlist"
            aria-current={isWishlist ? 'page' : undefined}
            className={`transition-colors ${isWishlist ? 'font-bold text-[#18754B]' : 'hover:text-[#18754B]'}`}
          >
            Նախընտրածներ
          </Link>
        </div>

        {contact && contact.freeDeliveryThreshold > 0 && (
          <p className="hidden font-medium text-[#18754B] lg:block">
            Անվճար առաքում՝ սկսած {formatDram(contact.freeDeliveryThreshold)} պատվերից
          </p>
        )}

        <div className="flex items-center gap-3">
          {phone && (
            <>
              <a
                href={telHref}
                aria-label={`Զանգահարել ${phone}`}
                className="group inline-flex items-center gap-1.5 transition-colors hover:text-[#18754B]"
              >
                <Phone className="h-3.5 w-3.5 text-[#18754B]" />
                Օգնություն՝{' '}
                <strong className="font-semibold text-[#18754B] group-hover:underline">
                  {phone}
                </strong>
              </a>
              <span className="text-gray-300">|</span>
            </>
          )}
          <span className="rounded-md bg-[#F3FBF7] px-2 py-0.5 font-semibold text-[#253D4E]">
            AMD (֏)
          </span>
        </div>
      </div>
    </div>
  )
}
