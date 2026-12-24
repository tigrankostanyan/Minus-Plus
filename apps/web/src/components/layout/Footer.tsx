import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { scrollPageToTop } from '~/lib/smoothScroll'
import type { Category } from '~/types/shop'
import { BrandLogo } from './BrandLogo'
import { FooterPaymentBadges } from './footer/FooterPaymentBadges'
import { FooterPromoColumn } from './footer/FooterPromoColumn'
import { buildFooterSocialLinks } from './footer/FooterSocialLinks'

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

  const phoneHref = phone ? `tel:${phone.replace(/[^+\d]/g, '')}` : ''
  const socialLinks = buildFooterSocialLinks(contact, phone, phoneHref)

  return (
    <footer className="cv-auto overflow-x-clip border-t border-[#E6E8EB] bg-[#F3F3F3] pb-8 pt-12 text-sm text-[#1A2433] [overflow-anchor:none] sm:pb-10 sm:pt-14">
      <div className="container-pm">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12 lg:gap-7">
          <div className="space-y-4 lg:col-span-3">
            <div className="inline-flex">
              <BrandLogo compact />
            </div>
            <p className="max-w-[260px] text-[13px] leading-relaxed text-[#5B6470]">
              {companyName}՝ ձեր ամենօրյա գնումների վստահելի առցանց հարթակը՝ մատչելի գներով և
              արագ առաքմամբ։
            </p>
            {hours && (
              <div className="inline-flex items-center gap-2 rounded-[8px] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1A2433] shadow-[0_1px_2px_rgba(26,36,51,0.05)]">
                <Clock className="h-3.5 w-3.5 text-[#10B468]" />
                <span>Ամեն օր՝ {hours}</span>
              </div>
            )}
          </div>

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
                    className="min-w-0 break-all transition-colors hover:text-[#0E9F5A]"
                  >
                    {email}
                  </a>
                </div>
              )}
              {socialLinks.length > 0 && <div className="hidden" />}
            </div>
          </div>

          <FooterPromoColumn
            contact={contact}
            district={district}
            freeThreshold={freeThreshold}
            socialLinks={socialLinks}
          />
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-[#E0E2E5] pt-6 sm:flex-row">
          <FooterPaymentBadges />

          <p suppressHydrationWarning className="text-center text-xs text-[#6B7280]">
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
