import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  PackageCheck,
  Phone,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import {
  buildDeliveryFaqItems,
  DeliveryFaqSection,
} from '~/components/info/DeliveryFaqSection'
import { DeliveryZonesSection } from '~/components/info/DeliveryZonesSection'
import { InfoPageHeaderBar } from '~/components/info/InfoPageHeaderBar'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { buildCanonicalUrl } from '~/utils/canonical'
import { serializeJsonLd } from '~/utils/safeHtml'

const PAGE_TITLE = 'Առաքում և վճարում | Plus-Minus'
const PAGE_DESCRIPTION =
  'Թարմ մթերքների արագ առաքում Ք. Արթիկում և հարակից համայնքներում՝ 35–50 րոպեում։ Անվճար առաքում 10,000 Դ-ից սկսած, կանխիկ և անկանխիկ վճարում։'

export const Route = createFileRoute('/delivery')({
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: 'description', content: PAGE_DESCRIPTION },
      { property: 'og:title', content: PAGE_TITLE },
      { property: 'og:description', content: PAGE_DESCRIPTION },
    ],
    links: [
      { rel: 'canonical', href: buildCanonicalUrl('/delivery') },
    ],
  }),
  component: DeliveryPage,
})

const ORDER_STEPS = [
  {
    step: '1',
    title: 'Ընտրեք ապրանքները',
    description: 'Ավելացրեք անհրաժեշտ մթերքները զամբյուղում՝ առանց ավելորդ գրանցումների։',
    icon: ShoppingBag,
  },
  {
    step: '2',
    title: 'Հաստատեք պատվերը',
    description: 'Լրացրեք տվյալները, ուղարկեք պատվերը և հետևեք կարգավիճակին։',
    icon: ClipboardCheck,
  },
  {
    step: '3',
    title: 'Ստացեք տեղում',
    description: 'Առաքիչը կապ կհաստատի և կհասցնի պատվերը նշված ժամկետում։',
    icon: PackageCheck,
  },
] as const

function DeliveryPage() {
  const { contact } = useStoreConfig()

  const phone = contact?.phone?.trim() || ''
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined
  const workingHours = contact?.workingHours?.daily?.trim() || '09:00–23:00'
  const deliveryDuration =
    contact?.deliveryDuration?.trim() ||
    contact?.workingHours?.deliveryDuration?.trim() ||
    '35-50 րոպե'
  const defaultDistrict = contact?.defaultDeliveryDistrict?.trim() || 'Ք. Արթիկ'
  const deliveryFee =
    typeof contact?.deliveryFee === 'number' ? contact.deliveryFee : 800
  const freeThreshold =
    typeof contact?.freeDeliveryThreshold === 'number'
      ? contact.freeDeliveryThreshold
      : 10000

  const formattedFee =
    deliveryFee === 0 ? 'Անվճար' : `${deliveryFee.toLocaleString('en-US')} Դ`
  const formattedThreshold =
    freeThreshold === 0
      ? 'Բոլոր պատվերների համար'
      : `${freeThreshold.toLocaleString('en-US')} Դ`

  const highlightBadges = [
    {
      icon: Sparkles,
      title:
        freeThreshold === 0
          ? 'Անվճար առաքում՝ բոլոր պատվերների համար'
          : `Անվճար առաքում՝ ${formattedThreshold}-ից սկսած`,
      subtitle: 'Խնայեք առաքման արժեքը մեծ գնումների դեպքում',
    },
    {
      icon: Truck,
      title: `Ստանդարտ առաքում՝ ${formattedFee}`,
      subtitle: 'Միասնական սակագին բոլոր համայնքների համար',
    },
    {
      icon: CreditCard,
      title: 'Կանխիկ և քարտով',
      subtitle: 'Վճարեք տեղում՝ կանխիկ կամ քարտով (POS տերմինալով)',
    },
  ]

  const faqJsonLd = serializeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: buildDeliveryFaqItems({
      phone,
      workingHours,
      deliveryFee,
      freeThreshold,
      deliveryDuration,
    }).map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  })

  return (
    <div className="container-pm space-y-10 py-5 sm:space-y-14 sm:py-8 lg:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd }} />

      <InfoPageHeaderBar active="delivery" />

      <section className="soft-reveal relative overflow-hidden rounded-3xl border border-[#DCEEE4] bg-gradient-to-br from-[#F3FBF7] via-white to-[#E9F9F0] p-5 shadow-[0_14px_40px_-22px_rgba(24,117,75,0.2)] sm:p-8 lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#1FD37F]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#DEF9EC]/80 blur-3xl"
        />

        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#BCE3C9] bg-white/90 px-3.5 py-1.5 text-xs font-bold text-[#0E9F5A] shadow-2xs">
              <Truck className="h-3.5 w-3.5" />
              Առաքում և վճարում
            </span>

            <h1 className="text-2xl font-extrabold leading-[1.2] tracking-tight text-[#253D4E] sm:text-4xl lg:text-[2.65rem]">
              Թարմ մթերքները՝ {deliveryDuration}-ում Ձեր դռան մոտ
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-[#4B5862] sm:text-base">
              Արագ առաքում {defaultDistrict}-ում և հարակից համայնքներում՝ ամեն օր {workingHours}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/shop" className="btn-primary px-5 py-3 text-xs sm:text-sm">
                <span>Սկսել գնումները</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              {phone && (
                <a href={telHref} className="btn-milk px-4 py-3 text-xs sm:text-sm">
                  <Phone className="h-4 w-4 text-[#0E9F5A]" />
                  <span>{phone}</span>
                </a>
              )}
            </div>
          </div>

          <div className="space-y-3 lg:col-span-5">
            {highlightBadges.map((badge) => {
              const Icon = badge.icon
              return (
                <div
                  key={badge.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-[#DCEEE4] bg-white/95 p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#1FD37F]/60 hover:shadow-md"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DEF9EC] text-[#0E9F5A]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-[#253D4E]">{badge.title}</h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#47525A]">
                      {badge.subtitle}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      <RevealOnScroll as="section" aria-labelledby="delivery-steps-heading" className="space-y-6">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCEEE4] bg-[#F8FAF9] px-3 py-1 text-xs font-bold text-[#0E9F5A]">
            Պարզ և արագ
          </span>
          <h2
            id="delivery-steps-heading"
            className="mt-2.5 text-xl font-extrabold tracking-tight text-[#253D4E] sm:text-2xl lg:text-3xl"
          >
            Ինչպես է աշխատում պատվերը
          </h2>
        </div>

        <div className="relative grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-3">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[16%] right-[16%] top-12 hidden border-t-2 border-dashed border-[#BCE3C9] md:block"
          />

          {ORDER_STEPS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.step}
                className="group relative rounded-2xl border border-[#ECECEC] bg-white p-6 transition-all duration-250 hover:-translate-y-1 hover:border-[#BCE3C9] hover:shadow-[0_14px_30px_-14px_rgba(37,61,78,0.14)] sm:rounded-3xl"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DEF9EC] text-[#0E9F5A] transition-colors group-hover:bg-[#1FD37F] group-hover:text-white">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full border border-[#BCE3C9] bg-[#F3FBF7] px-2.5 text-xs font-extrabold text-[#0E9F5A]">
                    Քայլ {item.step}
                  </span>
                </div>

                <h3 className="mt-5 text-base font-extrabold text-[#253D4E] sm:text-lg">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#47525A] sm:text-sm">
                  {item.description}
                </p>
              </div>
            )
          })}
        </div>
      </RevealOnScroll>

      <RevealOnScroll>
        <DeliveryZonesSection
          deliveryFee={deliveryFee}
          freeThreshold={freeThreshold}
          workingHours={workingHours}
          phone={phone}
          defaultDistrict={defaultDistrict}
          deliveryDuration={deliveryDuration}
        />
      </RevealOnScroll>

      <RevealOnScroll as="section" className="space-y-10">
        <div className="space-y-5">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#253D4E] sm:text-2xl lg:text-3xl">
              Վճարման եղանակներ
            </h2>
            <p className="mt-1.5 text-sm text-[#47525A]">
              Ընտրեք Ձեզ առավել հարմար տարբերակը պատվերի ձևակերպման ժամանակ։
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-[#ECECEC] bg-white p-6 transition-all duration-200 hover:border-[#BCE3C9] hover:shadow-[0_12px_28px_-14px_rgba(37,61,78,0.12)] sm:rounded-3xl">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DEF9EC] text-[#0E9F5A]">
                  <Banknote className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#253D4E] sm:text-lg">
                    Կանխիկ վճարում
                  </h3>
                  <p className="text-xs font-medium text-[#0E9F5A]">Առաքումը ստանալիս՝ տեղում</p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-[#4B5862] sm:text-sm">
                Վճարեք անմիջապես առաքիչին՝ պատվերը ստուգելուց և ընդունելուց հետո։ Առաքիչը
                մշտապես ունենում է անհրաժեշտ մանրադրամ՝ հարմարավետ հաշվարկի համար։
              </p>
              <ul className="mt-4 space-y-2 text-xs text-[#47525A]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1FD37F]" />
                  <span>Ոչ մի նախնական կանխավճար կամ քարտային տվյալ</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1FD37F]" />
                  <span>ՀԴՄ կտրոն և մանրամասն հաշիվ ապրանքների հետ միասին</span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-[#ECECEC] bg-white p-6 transition-all duration-200 hover:border-[#BCE3C9] hover:shadow-[0_12px_28px_-14px_rgba(37,61,78,0.12)] sm:rounded-3xl">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DEF9EC] text-[#0E9F5A]">
                  <CreditCard className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#253D4E] sm:text-lg">
                    Քարտով / Անկանխիկ
                  </h3>
                  <p className="text-xs font-medium text-[#0E9F5A]">
                    POS տերմինալով տեղում
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-[#4B5862] sm:text-sm">
                Վճարեք անկանխիկ՝ շարժական POS տերմինալով պատվերը ստանալիս՝ արագ և անվտանգ
                գործարքի համար։
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {['Visa', 'MasterCard', 'ArCa'].map((method) => (
                  <span
                    key={method}
                    className="rounded-full border border-[#DCEEE4] bg-[#F3FBF7] px-3 py-1 text-xs font-bold text-[#0E9F5A]"
                  >
                    {method}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <DeliveryFaqSection
          phone={phone}
          workingHours={workingHours}
          deliveryFee={deliveryFee}
          freeThreshold={freeThreshold}
          deliveryDuration={deliveryDuration}
        />

        <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-[#BCE3C9] bg-gradient-to-r from-[#F3FBF7] to-[#DEF9EC]/60 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#0E9F5A] shadow-2xs">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#253D4E] sm:text-base">
                Ունե՞ք հատուկ հարց կամ շտապ պատվեր
              </h3>
              <p className="mt-0.5 text-xs text-[#4B5862] sm:text-sm">
                Մեր թիմը կապի մեջ է ամեն օր՝ {workingHours}։
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {phone && (
              <a href={telHref} className="btn-primary px-4 py-2.5 text-xs">
                <Phone className="h-4 w-4" />
                <span>Զանգահարել {phone}</span>
              </a>
            )}
            <Link to="/about" className="btn-milk px-4 py-2.5 text-xs">
              <span>Մեր մասին</span>
            </Link>
          </div>
        </div>
      </RevealOnScroll>
    </div>
  )
}
