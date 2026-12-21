import { memo, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, Clock, Mail, MapPin, Phone, Truck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { scrollPageToTop } from '~/lib/smoothScroll'
import type { Category } from '~/types/shop'
import { formatDram } from '~/utils/format'
import { BrandLogo } from './BrandLogo'

function sanitizeSocialHref(url?: string | null): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return null
}

const PAYMENT_BADGES = ['ArCa', 'VISA', 'Mastercard', 'Idram', 'Կանխիկ'] as const

export const Footer = memo(function Footer({ categories }: { categories: Category[] }) {
  const { contact } = useStoreConfig()

  const address = contact?.address || ''
  const phone = contact?.phone || ''
  const email = contact?.email || ''
  const hours = contact?.workingHours?.daily || ''
  const companyName = contact?.companyName || '«Plus-Minus» Սուպերմարկետ'
  const district = contact?.defaultDeliveryDistrict || ''
  const freeThreshold =
    typeof contact?.freeDeliveryThreshold === 'number' ? contact.freeDeliveryThreshold : 0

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
    <footer className="cv-auto border-t border-[#E6E8EB] bg-[#F3F3F3] pb-8 pt-12 text-sm text-[#1A2433] sm:pb-10 sm:pt-14">
      <div className="container-pm">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12 lg:gap-7">
          {/* Col 1: Brand & Story */}
          <div className="space-y-4 lg:col-span-3">
            <div className="inline-flex">
              <BrandLogo compact />
            </div>
            <p className="max-w-[260px] text-[13px] leading-relaxed text-[#5B6470]">
              {companyName}՝ ձեր ամենօրյա թարմ մթերքների, կաթնամթերքի և հայկական բարիքների
              վստահելի առցանց սուպերմարկետը։
            </p>
            {hours && (
              <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-[#1A2433] shadow-[0_1px_2px_rgba(26,36,51,0.05)]">
                <Clock className="h-3.5 w-3.5 text-[#10B468]" />
                <span>Ամեն օր՝ {hours}</span>
              </div>
            )}
          </div>

          {/* Col 2: Categories */}
          <div className="lg:col-span-2">
            <h2 className="mb-4 text-[14px] font-bold text-[#1A2433]">Բաժիններ</h2>
            <ul className="space-y-2.5 text-[13px] text-[#5B6470]">
              {categories.slice(0, 7).map((cat) => (
                <li key={cat.slug}>
                  <Link
                    to="/shop"
                    search={{ category: cat.slug }}
                    onClick={() => scrollPageToTop()}
                    className="transition-colors hover:text-[#0E9F5A]"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Customer Help */}
          <div className="lg:col-span-2">
            <h2 className="mb-4 text-[14px] font-bold text-[#1A2433]">Օգնության կենտրոն</h2>
            <ul className="space-y-2.5 text-[13px] text-[#5B6470]">
              <li>
                <Link
                  to="/shop"
                  search={{}}
                  onClick={() => scrollPageToTop()}
                  className="transition-colors hover:text-[#0E9F5A]"
                >
                  Ամբողջ տեսականին
                </Link>
              </li>
              <li>
                <Link
                  to="/shop"
                  search={{ tab: 'deals' }}
                  onClick={() => scrollPageToTop()}
                  className="transition-colors hover:text-[#0E9F5A]"
                >
                  Օրվա հատուկ զեղչեր
                </Link>
              </li>
              <li>
                <Link
                  to="/shop"
                  search={{ tab: 'popular' }}
                  onClick={() => scrollPageToTop()}
                  className="transition-colors hover:text-[#0E9F5A]"
                >
                  Թոփ ապրանքներ
                </Link>
              </li>
              <li>
                <Link
                  to="/delivery"
                  onClick={() => scrollPageToTop()}
                  className="transition-colors hover:text-[#0E9F5A]"
                >
                  Առաքում և վճարում
                </Link>
              </li>
              <li>
                <Link
                  to="/about"
                  onClick={() => scrollPageToTop()}
                  className="transition-colors hover:text-[#0E9F5A]"
                >
                  Մեր մասին
                </Link>
              </li>
              <li>
                <Link
                  to="/cart"
                  onClick={() => scrollPageToTop()}
                  className="transition-colors hover:text-[#0E9F5A]"
                >
                  Իմ զամբյուղը
                </Link>
              </li>
              <li>
                <Link
                  to="/wishlist"
                  onClick={() => scrollPageToTop()}
                  className="transition-colors hover:text-[#0E9F5A]"
                >
                  Նախընտրածներ
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Contact (SAS-style bold phone hierarchy) */}
          <div className="lg:col-span-2">
            <h2 className="mb-4 text-[14px] font-bold text-[#1A2433]">Կապ մեզ հետ</h2>
            <div className="space-y-3 text-[13px] text-[#5B6470]">
              {phone && (
                <div>
                  <p className="text-[11px] text-[#8D9299]">Հեռախոսահամար</p>
                  <a
                    href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                    className="mt-0.5 inline-flex items-center gap-1.5 text-[16px] font-bold text-[#1A2433] transition-colors hover:text-[#0E9F5A]"
                  >
                    <Phone className="h-4 w-4 shrink-0 text-[#10B468]" />
                    <span>{phone}</span>
                  </a>
                </div>
              )}
              {address && (
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#10B468]" />
                  <span>{address}</span>
                </div>
              )}
              {email && (
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-[#10B468]" />
                  <a
                    href={`mailto:${email}`}
                    className="transition-colors hover:text-[#0E9F5A]"
                  >
                    {email}
                  </a>
                </div>
              )}
              {socialLinks.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {socialLinks.map((item) => (
                    <a
                      key={item.key}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={item.label}
                      title={item.label}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1A2433] shadow-[0_1px_3px_rgba(26,36,51,0.08)] transition-all hover:-translate-y-0.5 hover:bg-[#10B468] hover:text-white"
                    >
                      {item.icon}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Col 5: Glossy Green Plus-Minus Delivery Card (SAS ClubCard slot) */}
          <div className="lg:col-span-3">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1FD37F] via-[#10B468] to-[#0B874B] p-5 text-white shadow-[0_12px_28px_-10px_rgba(16,180,104,0.45)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/15"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-10 right-8 h-24 w-24 rounded-full bg-white/10"
              />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-xs">
                  <Truck className="h-3.5 w-3.5" />
                  <span>35–50 րոպեում</span>
                </span>
                <span className="text-[11px] font-bold tracking-wider text-white/85 uppercase">
                  Plus-Minus
                </span>
              </div>

              <h3 className="relative z-10 mt-4 text-[17px] font-bold leading-snug">
                {district ? `Արագ առաքում ${district}-ում` : 'Արագ և թարմ առաքում'}
              </h3>
              <p className="relative z-10 mt-1.5 text-xs leading-relaxed text-white/90">
                {freeThreshold > 0
                  ? `Անվճար առաքում՝ սկսած ${formatDram(freeThreshold)} պատվերից անմիջապես ձեր դռան մոտ։`
                  : 'Պատվիրեք թարմ մթերքներ օնլայն և ստացեք անմիջապես ձեր դռան մոտ։'}
              </p>

              <Link
                to="/shop"
                search={{}}
                onClick={() => scrollPageToTop()}
                className="relative z-10 mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#0E9F5A] shadow-xs transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <span>Սկսել գնումները</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Utility Bar: Payment methods + Copyright + Credits */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[#E0E2E5] pt-6 sm:flex-row">
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
            {PAYMENT_BADGES.map((method) => (
              <span
                key={method}
                className="rounded-md border border-[#E3E6EA] bg-white px-2.5 py-1 text-[11px] font-semibold tracking-tight text-[#45505E]"
              >
                {method}
              </span>
            ))}
          </div>

          <p
            suppressHydrationWarning
            className="text-center text-xs text-[#6B7280]"
          >
            © {new Date().getFullYear()} {companyName}։ Բոլոր իրավունքները պաշտպանված են։
          </p>

          <p className="text-center text-xs text-[#6B7280] sm:text-right">
            Կայքը պատրաստված է{' '}
            <a
              href="https://myitsoft.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#0E9F5A] transition-colors hover:underline"
            >
              MyITSoft
            </a>
            -ի կողմից
          </p>
        </div>
      </div>
    </footer>
  )
})
