import { useEffect, useRef, useState } from 'react'
import { Headphones } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { HeaderCartLink, HeaderWishlistLink } from './HeaderShopLinks'

export function StickyNavActions() {
  const [isScrolled, setIsScrolled] = useState(false)
  const scrolledRef = useRef(false)
  const { contact } = useStoreConfig()
  const phone = contact?.phone || ''

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 576px)')
    const onScroll = () => {
      if (!mq.matches || document.documentElement.classList.contains('pm-scroll-locked')) return
      const next = window.scrollY > 88
      if (next !== scrolledRef.current) {
        scrolledRef.current = next
        setIsScrolled(next)
      }
    }
    const onMediaChange = () => {
      if (!mq.matches && scrolledRef.current) {
        scrolledRef.current = false
        setIsScrolled(false)
      } else if (mq.matches) {
        onScroll()
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    mq.addEventListener('change', onMediaChange)
    return () => {
      window.removeEventListener('scroll', onScroll)
      mq.removeEventListener('change', onMediaChange)
    }
  }, [])

  return (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
      {phone && (
        <a
          href={`tel:${phone.replace(/[^\d+]/g, '')}`}
          className={`group transition-colors ${
            isScrolled ? 'hidden items-center gap-2 2xl:flex' : 'hidden items-center gap-2 xl:flex'
          }`}
        >
          <span className="sr-only">Զանգահարել </span>
          <Headphones aria-hidden="true" className="h-6 w-6 text-[#253D4E] transition-colors group-hover:text-[#0E9F5A]" />
          <div>
            <p className="text-sm font-extrabold leading-none text-[#0E9F5A] transition-colors group-hover:text-[#0E9F5A]">
              {phone}
            </p>
            <p className="text-[10px] text-[#47525A]">Ամենօրյա սպասարկում</p>
          </div>
        </a>
      )}

      {isScrolled && (
        <div className="soft-reveal flex items-center gap-1.5 sm:gap-2">
          <HeaderWishlistLink compact />
          <HeaderCartLink compact />
        </div>
      )}
    </div>
  )
}
