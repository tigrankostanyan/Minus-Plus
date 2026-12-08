import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { scrollPageToTop } from '~/lib/smoothScroll'
import type { Category } from '~/types/shop'
import { BrandLogo } from './BrandLogo'

export const Footer = memo(function Footer({ categories }: { categories: Category[] }) {
  const { contact } = useStoreConfig()

  const address = contact?.address || ''
  const phone = contact?.phone || ''
  const email = contact?.email || ''
  const hours = contact?.workingHours?.daily || ''
  const companyName = contact?.companyName || '«Plus-Minus» Սուպերմարկետ'
  const district = contact?.defaultDeliveryDistrict || ''

  return (
    <footer className="cv-auto border-t border-[#ECECEC] bg-white pt-8 pb-6 text-sm text-[#253D4E] sm:pt-12 sm:pb-8">
      <div className="container-pm grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
        <div className="space-y-4">
          <BrandLogo compact />
          <p className="text-xs leading-relaxed text-[#59656E]">
            {companyName}՝ ձեր ամենօրյա թարմ մթերքների, կաթնամթերքի և հայկական բարիքների
            վստահելի հարթակն է։
          </p>
          <ul className="space-y-2 text-xs text-[#59656E]">
            {address && (
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-[#18754B]" />
                {address}
              </li>
            )}
            {phone && (
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-[#18754B]" />
                <a
                  href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                  className="transition-colors hover:text-[#18754B]"
                >
                  {phone}
                </a>
              </li>
            )}
            {email && (
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-[#18754B]" />
                <a
                  href={`mailto:${email}`}
                  className="transition-colors hover:text-[#18754B]"
                >
                  {email}
                </a>
              </li>
            )}
            {hours && (
              <li className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-[#18754B]" />
                Ամեն օր՝ {hours}
              </li>
            )}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-base font-bold text-[#253D4E]">Հիմնական բաժիններ</h2>
          <ul className="space-y-2.5 text-xs text-[#59656E]">
            {categories.slice(0, 6).map((cat) => (
              <li key={cat.slug}>
                <Link
                  to="/shop"
                  search={{ category: cat.slug }}
                  onClick={() => scrollPageToTop()}
                  className="hover:text-[#18754B] transition-colors"
                >
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-base font-bold text-[#253D4E]">Հաճախորդների համար</h2>
          <ul className="space-y-2.5 text-xs text-[#59656E]">
            <li>
              <Link
                to="/shop"
                search={{}}
                onClick={() => scrollPageToTop()}
                className="hover:text-[#18754B] transition-colors"
              >
                Ամբողջ տեսականին
              </Link>
            </li>
            <li>
              <Link
                to="/cart"
                onClick={() => scrollPageToTop()}
                className="hover:text-[#18754B] transition-colors"
              >
                Իմ զամբյուղը
              </Link>
            </li>
            <li>
              <Link
                to="/wishlist"
                onClick={() => scrollPageToTop()}
                className="hover:text-[#18754B] transition-colors"
              >
                Նախընտրած ապրանքներ
              </Link>
            </li>
            <li>
              <Link
                to="/shop"
                search={{ tab: 'deals' }}
                onClick={() => scrollPageToTop()}
                className="hover:text-[#18754B] transition-colors"
              >
                Օրվա հատուկ զեղչեր
              </Link>
            </li>
            <li>
              <Link
                to="/delivery"
                onClick={() => scrollPageToTop()}
                className="hover:text-[#18754B] transition-colors"
              >
                Առաքում և վճարում
              </Link>
            </li>
            <li>
              <Link
                to="/about"
                onClick={() => scrollPageToTop()}
                className="hover:text-[#18754B] transition-colors"
              >
                Մեր մասին
              </Link>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl bg-[#F3FBF7] p-5 border border-[#DEF9EC]">
          <h2 className="text-base font-bold text-[#253D4E]">
            {district ? `Արագ առաքում ${district}-ում` : 'Արագ առաքում'}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#59656E]">
            Պատվիրեք թարմ մթերքներ րոպեների ընթացքում և ստացեք 35-50 րոպեում անմիջապես ձեր դռան մոտ։
          </p>
          <Link
            to="/shop"
            search={{}}
            onClick={() => scrollPageToTop()}
            className="btn-primary mt-4 px-4 py-2 text-xs"
          >
            Սկսել գնումները
          </Link>
        </div>
      </div>

      <div className="container-pm mt-8 flex flex-col items-center justify-between gap-2 border-t border-[#ECECEC] pt-6 text-center text-xs text-[#59656E] sm:mt-10 sm:flex-row sm:text-left">
        <p suppressHydrationWarning>© {new Date().getFullYear()} {companyName}։ Բոլոր իրավունքները պաշտպանված են։</p>
        <p className="sm:text-right">
          Կայքը պատրաստված է{' '}
          <a
            href="https://myitsoft.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#18754B] transition-colors hover:text-[#145E3C] hover:underline"
          >
            MyITSoft
          </a>
          -ի կողմից
        </p>
      </div>
    </footer>
  )
})
