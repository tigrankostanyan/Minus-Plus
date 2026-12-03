import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRight,
  BadgePercent,
  Clock,
  Leaf,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import logoImg from '~/assets/logo.webp'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import { InfoPageHeaderBar } from '~/components/info/InfoPageHeaderBar'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { fetchAboutSettings } from '~/services/productService'
import { useLiveSiteLogoUrl } from '~/store/siteLogoStore'
import { buildCanonicalUrl } from '~/utils/canonical'

const PAGE_TITLE = 'Մեր մասին | Plus-Minus Առցանց Սուպերմարկետ'
const PAGE_DESCRIPTION =
  '«Plus-Minus» Առցանց Սուպերմարկետ՝ ամենօրյա թարմ մթերքներ, կաթնամթերք, միրգ-բանջարեղեն և արագ առաքում Ք. Արթիկում ու հարակից համայնքներում։'

const DEFAULT_STORY_PARAGRAPHS = [
  '«Plus-Minus»-ը ստեղծվել է մեկ պարզ նպատակով՝ Ձեր ամենօրյա գնումները դարձնել առավել հարմար, արագ և վստահելի։ Մեր թիմը ամեն առավոտ ընտրում է թարմ կաթնամթերք, գյուղական և ֆերմերային արտադրանք, հյութալի միրգ ու բանջարեղեն, ինչպես նաև ամենօրյա անհրաժեշտ ապրանքներ՝ անմիջապես վստահելի արտադրողներից։',
  'Յուրաքանչյուր պատվեր հավաքվում է անհատական ուշադրությամբ՝ ստուգելով պահպանման ժամկետները, փաթեթավորման ամբողջականությունն ու ջերմային ռեժիմը։ Մենք հոգում ենք, որպեսզի Դուք խնայեք Ձեր թանկ ժամանակը և ստանաք նույն խնամքով ընտրված մթերքները, ինչպես ինքներդ կընտրեիք խանութում։',
]

export const Route = createFileRoute('/about')({
  loader: () => fetchAboutSettings(),
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: 'description', content: PAGE_DESCRIPTION },
      { property: 'og:title', content: PAGE_TITLE },
      { property: 'og:description', content: PAGE_DESCRIPTION },
    ],
    links: [
      { rel: 'canonical', href: buildCanonicalUrl('/about') },
    ],
  }),
  component: AboutPage,
})

const CORE_VALUES = [
  {
    icon: Leaf,
    title: '100% Թարմություն',
    description:
      'Հետևում ենք պահպանման ժամկետներին ու մթերքի որակին՝ ապահովելով թարմ տեսականի ամեն օր։',
  },
  {
    icon: Truck,
    title: 'Արագ առաքում',
    description:
      '35–50 րոպեում՝ հստակ ժամանակացույցով անմիջապես Ձեր տան կամ աշխատավայրի դռան մոտ։',
  },
  {
    icon: BadgePercent,
    title: 'Հարմար գներ ու ակցիաներ',
    description:
      'Մշտական զեղչեր և շահավետ առաջարկներ ամենօրյա պահանջարկ ունեցող սիրված մթերքների համար։',
  },
  {
    icon: ShieldCheck,
    title: 'Որակի երաշխիք',
    description:
      'Խնդրի դեպքում արագ կապ և լուծում տեղում՝ հեշտ վերադարձով կամ փոխանակմամբ։',
  },
] as const

function AboutPage() {
  const about = Route.useLoaderData()
  const { contact, logoUrl } = useStoreConfig()
  const liveLogoUrl = useLiveSiteLogoUrl()
  const resolvedLogoSrc = (liveLogoUrl !== undefined ? liveLogoUrl : logoUrl) || logoImg
  const [failedLogoSrc, setFailedLogoSrc] = useState<string | null>(null)
  const aboutLogoSrc = failedLogoSrc === resolvedLogoSrc ? logoImg : resolvedLogoSrc

  const phone = contact?.phone?.trim() || '+37410500888'
  const telHref = `tel:${phone.replace(/[^\d+]/g, '')}`
  const workingHours = contact?.workingHours?.daily?.trim() || '09:00 – 23:00'
  const address = contact?.address?.trim() || ''
  const defaultDistrict = contact?.defaultDeliveryDistrict?.trim() || 'Ք. Արթիկ'
  const districtsCount = contact?.deliveryDistricts?.length
    ? String(contact.deliveryDistricts.length)
    : '12+'

  const heroTitle = about?.title?.trim() || '«Plus-Minus» Առցանց Սուպերմարկետ — թարմություն ամեն օր'
  const dbParagraphs = (about?.description || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
  const storyParagraphs = dbParagraphs.length > 0 ? dbParagraphs : DEFAULT_STORY_PARAGRAPHS

  const storeStats = [
    { value: '35–50 ր', label: 'Միջին առաքման ժամկետ' },
    { value: districtsCount, label: 'Սպասարկվող համայնք' },
    { value: workingHours, label: 'Աշխատում ենք ամեն օր' },
    { value: '100%', label: 'Թարմության ստուգում' },
  ]

  return (
    <div className="container-pm space-y-10 py-5 sm:space-y-14 sm:py-8 lg:py-10">
      <InfoPageHeaderBar active="about" />

      {/* 1. Hero / Brand Story Section */}
      <section className="soft-reveal relative overflow-hidden rounded-3xl border border-[#DCEEE4] bg-gradient-to-br from-[#F3FBF7] via-white to-[#EDF9F2] p-5 shadow-[0_14px_40px_-22px_rgba(24,117,75,0.2)] sm:p-8 lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#3BB77E]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-[#DEF9EC]/80 blur-3xl"
        />

        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#BCE3C9] bg-white/90 px-3.5 py-1.5 text-xs font-bold text-[#18754B] shadow-2xs">
              <Leaf className="h-3.5 w-3.5" />
              Մեր պատմությունը
            </span>

            <h1 className="text-2xl font-extrabold leading-[1.2] tracking-tight text-[#253D4E] sm:text-4xl lg:text-[2.6rem]">
              {heroTitle}
            </h1>

            <div className="max-w-2xl space-y-3.5 text-sm leading-relaxed text-[#4B5862] sm:text-base">
              {storyParagraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/shop" className="btn-primary px-5 py-3 text-xs sm:text-sm">
                <span>Դիտել տեսականին</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/delivery" className="btn-milk px-5 py-3 text-xs sm:text-sm">
                <span>Առաքման պայմաններ</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#DCEEE4] bg-white/95 p-6 shadow-[0_16px_40px_-16px_rgba(24,117,75,0.16)] sm:p-7">
              <div className="flex items-center justify-between gap-4 border-b border-[#F0F4F2] pb-5">
                <img
                  src={aboutLogoSrc}
                  alt="Plus-Minus Սուպերմարկետ"
                  width={240}
                  height={120}
                  decoding="async"
                  draggable={false}
                  onError={() => {
                    if (aboutLogoSrc !== logoImg) setFailedLogoSrc(resolvedLogoSrc)
                  }}
                  className="h-11 w-auto select-none object-contain sm:h-12"
                />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BCE3C9] bg-[#F3FBF7] px-3 py-1 text-[11px] font-bold text-[#18754B]">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {defaultDistrict} և շրջակայք
                </span>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[#59656E] sm:text-sm">
                Տեղական արտադրանք, թարմ բարիքներ և սրտացավ սպասարկում՝ մեկ հարթակում։
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3">
                {storeStats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-[#ECECEC] bg-[#F8FAF9] p-3.5 transition-colors hover:border-[#BCE3C9]"
                  >
                    <p className="text-base font-extrabold text-[#18754B] sm:text-lg">
                      {stat.value}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium leading-snug text-[#59656E] sm:text-xs">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Values / Advantages (4-Card Grid) */}
      <RevealOnScroll as="section" aria-labelledby="about-values-heading" className="space-y-6">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCEEE4] bg-[#F8FAF9] px-3 py-1 text-xs font-bold text-[#18754B]">
            Ինչու ընտրել մեզ
          </span>
          <h2
            id="about-values-heading"
            className="mt-2.5 text-xl font-extrabold tracking-tight text-[#253D4E] sm:text-2xl lg:text-3xl"
          >
            Մեր արժեքներն ու առավելությունները
          </h2>
          <p className="mt-1.5 text-sm text-[#59656E]">
            Սկզբունքներ, որոնց շնորհիվ մեր հաճախորդները վստահում են իրենց ամենօրյա գնումները։
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {CORE_VALUES.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="group rounded-2xl border border-[#ECECEC] bg-white p-6 transition-all duration-250 hover:-translate-y-1 hover:border-[#BCE3C9] hover:shadow-[0_14px_30px_-14px_rgba(37,61,78,0.14)] sm:rounded-3xl"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DEF9EC] text-[#18754B] transition-colors group-hover:bg-[#3BB77E] group-hover:text-white">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-5 text-base font-extrabold text-[#253D4E] sm:text-lg">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#59656E] sm:text-sm">
                  {item.description}
                </p>
              </div>
            )
          })}
        </div>
      </RevealOnScroll>

      {/* 3. Contact & Working Hours (CTA Banner) */}
      <RevealOnScroll
        as="section"
        aria-labelledby="about-cta-heading"
        className="relative overflow-hidden rounded-3xl border border-[#BCE3C9] bg-gradient-to-r from-[#EBF9F1] via-[#F3FBF7] to-[#DEF9EC] p-6 sm:p-8 lg:p-10"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -bottom-16 h-56 w-56 rounded-full bg-[#3BB77E]/15 blur-3xl"
        />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-xl space-y-3">
            <h2
              id="about-cta-heading"
              className="text-xl font-extrabold text-[#253D4E] sm:text-2xl lg:text-3xl"
            >
              Պատրա՞ստ եք Ձեր հաջորդ թարմ գնումներին
            </h2>
            <p className="text-xs leading-relaxed text-[#4B5862] sm:text-sm">
              Մենք պատրաստ ենք սպասարկել Ձեզ ամեն օր՝ առանց ընդմիջումների։
              {address ? ` Հասցե՝ ${address}։` : ''}
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={telHref}
                className="inline-flex items-center gap-2.5 rounded-2xl border border-[#BCE3C9] bg-white px-4 py-2.5 text-xs font-bold text-[#253D4E] shadow-2xs transition-colors hover:border-[#3BB77E] hover:text-[#18754B] sm:text-sm"
              >
                <Phone className="h-4 w-4 text-[#18754B]" />
                <span>{phone}</span>
              </a>
              <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[#BCE3C9] bg-white px-4 py-2.5 text-xs font-bold text-[#253D4E] shadow-2xs sm:text-sm">
                <Clock className="h-4 w-4 text-[#18754B]" />
                <span>Ամեն օր՝ {workingHours}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/shop" className="btn-primary px-6 py-3.5 text-sm">
              <span>Գնալ խանութ</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/delivery" className="btn-milk px-5 py-3.5 text-sm">
              <span>Առաքում և վճարում</span>
            </Link>
          </div>
        </div>
      </RevealOnScroll>
    </div>
  )
}
