import { memo, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { scrollPageToTop } from '~/lib/smoothScroll'
import type { Category } from '~/types/shop'
import { BrandLogo } from './BrandLogo'

function sanitizeSocialHref(url?: string | null): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return null
}

export const Footer = memo(function Footer({ categories }: { categories: Category[] }) {
  const { contact } = useStoreConfig()

  const address = contact?.address || ''
  const phone = contact?.phone || ''
  const email = contact?.email || ''
  const hours = contact?.workingHours?.daily || ''
  const companyName = contact?.companyName || '«Plus-Minus» Սուպերմարկետ'
  const district = contact?.defaultDeliveryDistrict || ''

  const socialLinks: Array<{ key: string; label: string; href: string; icon: ReactNode }> = [
    {
      key: 'instagram',
      label: 'Instagram',
      href: sanitizeSocialHref(contact?.instagram),
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
    {
      key: 'facebook',
      label: 'Facebook',
      href: sanitizeSocialHref(contact?.facebook),
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
          <path d="M14.2 21v-7.8h2.6l.4-3h-3V8.2c0-.9.3-1.5 1.5-1.5h1.6V4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.2H8.3v3h2.6V21h3.3z" />
        </svg>
      ),
    },
    {
      key: 'telegram',
      label: 'Telegram',
      href: sanitizeSocialHref(contact?.telegram),
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
          <path d="M20.7 4.4 3.5 11.1c-1.1.4-1.1 1.1-.2 1.4l4.4 1.4 10.2-6.4c.5-.3.9-.1.5.2l-8.3 7.5-.3 4.5c.5 0 .7-.2 1-.5l2.4-2.3 5 3.7c.9.5 1.6.2 1.8-.9l3.2-15.1c.3-1.3-.5-1.9-1.5-1.2z" />
        </svg>
      ),
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      href: sanitizeSocialHref(contact?.whatsapp),
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
          <path d="M20.5 11.8a8.5 8.5 0 0 1-12.5 7.5L3.5 20.5l1.3-4.3A8.5 8.5 0 1 1 20.5 11.8z" />
          <path d="M9.3 8.8c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.4 0 .6l-.4.6c-.1.1-.1.3 0 .5.4.8 1.2 1.6 2 2 .2.1.4.1.5 0l.7-.5c.2-.1.4-.1.6 0l1.6.8c.2.1.4.3.4.5 0 .6-.4 1.3-1 1.5-.6.2-1.4.2-2.6-.3-1.4-.6-2.9-1.9-3.8-3.3-.6-.9-.9-1.8-.9-2.5 0-.6.3-1.1.5-1.5z" />
        </svg>
      ),
    },
  ].flatMap((item) => (item.href ? [{ ...item, href: item.href }] : []))

  return (
    <footer className="cv-auto border-t border-white/10 bg-[#000000] pt-10 pb-7 text-sm text-white sm:pt-14 sm:pb-9">
      <div className="container-pm grid grid-cols-1 gap-7 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
        <div className="space-y-4">
          <div className="inline-flex rounded-xl bg-white/95 px-3 py-1.5 shadow-sm">
            <BrandLogo compact />
          </div>
          <p className="text-xs leading-relaxed text-white/65">
            {companyName}՝ ձեր ամենօրյա թարմ մթերքների, կաթնամթերքի և հայկական բարիքների
            վստահելի հարթակն է։
          </p>
          <ul className="space-y-2.5 text-xs text-white/75">
            {address && (
              <li className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-[#1FD37F]" />
                <span>{address}</span>
              </li>
            )}
            {phone && (
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#1FD37F]" />
                <a
                  href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                  className="transition-colors hover:text-[#1FD37F]"
                >
                  {phone}
                </a>
              </li>
            )}
            {email && (
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#1FD37F]" />
                <a
                  href={`mailto:${email}`}
                  className="transition-colors hover:text-[#1FD37F]"
                >
                  {email}
                </a>
              </li>
            )}
            {hours && (
              <li className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-[#1FD37F]" />
                <span>Ամեն օր՝ {hours}</span>
              </li>
            )}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-base font-bold text-white">Հիմնական բաժիններ</h2>
          <ul className="space-y-2.5 text-xs text-white/70">
            {categories.slice(0, 6).map((cat) => (
              <li key={cat.slug}>
                <Link
                  to="/shop"
                  search={{ category: cat.slug }}
                  onClick={() => scrollPageToTop()}
                  className="transition-colors hover:text-[#1FD37F]"
                >
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-base font-bold text-white">Հաճախորդների համար</h2>
          <ul className="space-y-2.5 text-xs text-white/70">
            <li>
              <Link
                to="/shop"
                search={{}}
                onClick={() => scrollPageToTop()}
                className="transition-colors hover:text-[#1FD37F]"
              >
                Ամբողջ տեսականին
              </Link>
            </li>
            <li>
              <Link
                to="/cart"
                onClick={() => scrollPageToTop()}
                className="transition-colors hover:text-[#1FD37F]"
              >
                Իմ զամբյուղը
              </Link>
            </li>
            <li>
              <Link
                to="/wishlist"
                onClick={() => scrollPageToTop()}
                className="transition-colors hover:text-[#1FD37F]"
              >
                Նախընտրած ապրանքներ
              </Link>
            </li>
            <li>
              <Link
                to="/shop"
                search={{ tab: 'deals' }}
                onClick={() => scrollPageToTop()}
                className="transition-colors hover:text-[#1FD37F]"
              >
                Օրվա հատուկ զեղչեր
              </Link>
            </li>
            <li>
              <Link
                to="/delivery"
                onClick={() => scrollPageToTop()}
                className="transition-colors hover:text-[#1FD37F]"
              >
                Առաքում և վճարում
              </Link>
            </li>
            <li>
              <Link
                to="/about"
                onClick={() => scrollPageToTop()}
                className="transition-colors hover:text-[#1FD37F]"
              >
                Մեր մասին
              </Link>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
          <h2 className="text-base font-bold text-white">
            {district ? `Արագ առաքում ${district}-ում` : 'Արագ առաքում'}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-white/65">
            Պատվիրեք թարմ մթերքներ րոպեների ընթացքում և ստացեք 35-50 րոպեում անմիջապես ձեր դռան մոտ։
          </p>
          <Link
            to="/shop"
            search={{}}
            onClick={() => scrollPageToTop()}
            className="btn-primary mt-4 px-4 py-2.5 text-xs"
          >
            Սկսել գնումները
          </Link>

          {socialLinks.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
              {socialLinks.map((item) => (
                <a
                  key={item.key}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.label}
                  title={item.label}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.06] text-white/80 transition-[transform,background-color,border-color,color] duration-200 hover:-translate-y-0.5 hover:border-[#1FD37F]/60 hover:bg-[#1FD37F]/15 hover:text-[#1FD37F]"
                >
                  {item.icon}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="container-pm mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-center text-xs text-white/55 sm:mt-10 sm:flex-row sm:text-left">
        <p suppressHydrationWarning>© {new Date().getFullYear()} {companyName}։ Բոլոր իրավունքները պաշտպանված են։</p>
        <p className="sm:text-right">
          Կայքը պատրաստված է{' '}
          <a
            href="https://myitsoft.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#1FD37F] transition-colors hover:text-[#2EE38F] hover:underline"
          >
            MyITSoft
          </a>
          -ի կողմից
        </p>
      </div>
    </footer>
  )
})
