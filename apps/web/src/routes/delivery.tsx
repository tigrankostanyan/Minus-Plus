import { useMemo, useState, type FormEvent } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRight,
  BadgePercent,
  CheckCircle2,
  Clock,
  CreditCard,
  Headphones,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Wallet,
} from 'lucide-react'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import {
  buildDeliveryFaqItems,
  DeliveryFaqSection,
} from '~/components/info/DeliveryFaqSection'
import {
  DeliveryPromoVisual,
  DeliveryVanScene,
} from '~/components/info/DeliveryIllustrations'
import { DEFAULT_DELIVERY_ZONES } from '~/components/info/DeliveryZonesSection'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { buildCanonicalUrl } from '~/utils/canonical'
import { serializeJsonLd } from '~/utils/safeHtml'

const PAGE_TITLE = 'Առաքում և վճարում | Plus-Minus'
const PAGE_DESCRIPTION =
  'Թարմ մթերքների արագ առաքում Ք. Արթիկում և հարակից համայնքներում՝ 35–50 րոպեում։ Անվճար առաքում՝ 10,000 ֏ և ավելի արժեքով պատվերների դեպքում, կանխիկ և անկանխիկ վճարում։'

export const Route = createFileRoute('/delivery')({
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: 'description', content: PAGE_DESCRIPTION },
      { property: 'og:title', content: PAGE_TITLE },
      { property: 'og:description', content: PAGE_DESCRIPTION },
    ],
    links: [{ rel: 'canonical', href: buildCanonicalUrl('/delivery') }],
  }),
  component: DeliveryPage,
})

function DeliveryPage() {
  const { contact } = useStoreConfig()
  const [zoneQuery, setZoneQuery] = useState('')
  const [checkedQuery, setCheckedQuery] = useState<string | null>(null)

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

  const zones = useMemo(() => {
    const fromConfig = contact?.deliveryDistricts?.filter((d) => d.trim().length > 0)
    return fromConfig && fromConfig.length > 0 ? fromConfig : DEFAULT_DELIVERY_ZONES
  }, [contact?.deliveryDistricts])

  const formattedFee =
    deliveryFee === 0 ? 'Անվճար' : `${deliveryFee.toLocaleString('en-US')} ֏`
  const formattedThreshold =
    freeThreshold === 0
      ? 'բոլոր պատվերների համար'
      : `${freeThreshold.toLocaleString('en-US')} ֏ և ավելի արժեքով պատվերների դեպքում`

  const matchedZone = useMemo(() => {
    const q = (checkedQuery ?? '').trim().toLowerCase()
    if (!q) return null
    return (
      zones.find((z) => {
        const cleanZone = z.replace(/^Ք[.․]?\s*/i, '').toLowerCase()
        return cleanZone.includes(q) || z.toLowerCase().includes(q) || q.includes(cleanZone)
      }) ?? null
    )
  }, [checkedQuery, zones])

  const handleZoneCheck = (e: FormEvent) => {
    e.preventDefault()
    const clean = zoneQuery.trim()
    if (!clean) {
      document.getElementById('delivery-faq')?.scrollIntoView({ behavior: 'smooth' })
      return
    }
    setCheckedQuery(clean)
  }

  const trustFeatures = [
    {
      icon: Truck,
      title: 'Արագ առաքում',
      desc: `Ստացեք Ձեր պատվերը ${deliveryDuration}-ում`,
    },
    {
      icon: ShieldCheck,
      title: 'Թարմ և ապահով',
      desc: 'Որակի և ժամկետների լիարժեք վերահսկում',
    },
    {
      icon: PackageCheck,
      title: 'Ճշգրիտ հավաքագրում',
      desc: 'Խնամքով փաթեթավորում ամեն քայլում',
    },
    {
      icon: Headphones,
      title: 'Ամենօրյա աջակցություն',
      desc: `Միշտ կապի մեջ ենք՝ ${workingHours}`,
    },
  ]

  const serviceCards = [
    {
      icon: Truck,
      title: 'Ստանդարտ առաքում',
      desc:
        freeThreshold === 0
          ? `Ամենօրյա մթերքների անվճար առաքում ${defaultDistrict}-ում և բոլոր համայնքներում։`
          : `Ամենօրյա մթերքների առաքում միասնական ${formattedFee} սակագնով, անվճար առաքում՝ ${formattedThreshold}։`,
      linkLabel: 'Սկսել գնումները',
      to: '/shop' as const,
    },
    {
      icon: Clock,
      title: 'Էքսպրես առաքում',
      desc: `Շտապ պատվերների արագ հավաքագրում և առաքում ընդամենը ${deliveryDuration}-ի ընթացքում։`,
      linkLabel: 'Հաճախ տրվող հարցեր',
      href: '#delivery-faq',
    },
    {
      icon: CreditCard,
      title: 'Կանխիկ և POS վճարում',
      desc: 'Վճարեք պատվերը ստանալիս՝ կանխիկ կամ շարժական POS տերմինալով (ArCa, VISA, Mastercard)։',
      linkLabel: 'Իմանալ ավելին',
      href: '#delivery-faq',
    },
    {
      icon: Store,
      title: 'Ստացում խանութից',
      desc: 'Պատվիրեք օնլայն և վերցրեք պատրաստի զամբյուղը մեր խանութից՝ Ձեզ հարմար ժամի։',
      linkLabel: 'Խանութի հասցեն',
      to: '/contact' as const,
    },
  ]

  const whyChooseItems = [
    {
      icon: BadgePercent,
      title: 'Մատչելի սակագներ',
      desc:
        freeThreshold === 0
          ? 'Լիովին անվճար առաքում բոլոր պատվերների համար'
          : `Միասնական ${formattedFee} սակագին և անվճար առաքում՝ ${formattedThreshold}`,
    },
    {
      icon: ShoppingBag,
      title: 'Հեշտ պատվիրում',
      desc: 'Պատվիրեք հաշված վայրկյանների ընթացքում՝ առանց գրանցման',
    },
    {
      icon: ShieldCheck,
      title: 'Ստուգում տեղում',
      desc: 'Ստուգեք մթերքների թարմությունն ու տեսքը ստանալիս',
    },
    {
      icon: Wallet,
      title: 'Վճարման ընտրություն',
      desc: 'Վճարեք կանխիկ կամ քարտով՝ POS տերմինալով տեղում',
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
    <div className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd }} />

      {/* === FULL-BLEED TOP HERO + 4-COLUMN TRUST BAND === */}
      <section className="w-full bg-[#F2FBF6]">
        <div className="mx-auto max-w-[1320px] px-4 pt-6 pb-4 sm:px-6 sm:pt-8 sm:pb-5 lg:px-8 lg:pt-8 lg:pb-4">
          <div className="soft-reveal grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Left Copy & Search Input */}
            <div className="space-y-5 lg:col-span-6">
              <span className="inline-block rounded-[6px] bg-[#E0F5EA] px-3.5 py-1.5 text-[11px] font-extrabold tracking-[0.13em] text-[#0E8A4D] uppercase">
                Արագ և հուսալի առաքում
              </span>

              <h1 className="text-[32px] font-extrabold leading-[1.09] tracking-[-0.03em] text-[#18222F] sm:text-[46px] lg:text-[54px]">
                Ձեր գնումները՝
                <br />
                մեր հոգածությամբ
              </h1>

              <p className="max-w-[460px] text-sm leading-[1.68] text-[#4E5D6C] sm:text-[15.5px]">
                Առաքում ենք Ձեր ամենօրյա թարմ մթերքները ապահով և ճիշտ ժամանակին՝{' '}
                {defaultDistrict}-ում և հարակից համայնքներում։ Պարզ, արագ և հուսալի առաքում
                Ձեր առօրյա կարիքների համար։
              </p>

              {/* Floating White Location / Zone Search Bar */}
              <form onSubmit={handleZoneCheck} className="max-w-[430px] pt-2">
                <label htmlFor="delivery-zone-check" className="sr-only">
                  Ստուգեք Ձեր բնակավայրը
                </label>
                <div className="flex items-center gap-2 rounded-[8px] border border-[#E2F1E8] bg-white py-1.5 pr-1.5 pl-3.5 shadow-[0_14px_34px_-12px_rgba(14,75,45,0.13)] transition-colors focus-within:border-[#10B468]">
                  <MapPin className="h-4.5 w-4.5 shrink-0 text-[#2E3B48]" aria-hidden="true" />
                  <input
                    id="delivery-zone-check"
                    type="text"
                    value={zoneQuery}
                    onChange={(e) => {
                      setZoneQuery(e.target.value)
                      if (checkedQuery !== null) setCheckedQuery(null)
                    }}
                    placeholder="Ստուգեք Ձեր բնակավայրը..."
                    className="min-w-0 flex-1 bg-transparent py-1.5 text-[13.5px] text-[#18222F] placeholder:text-[#8A96A3] outline-none sm:text-sm"
                  />
                  <button
                    type="submit"
                    aria-label="Ստուգել առաքման տարածքը"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-[#10B468] text-white shadow-[0_6px_14px_-3px_rgba(16,180,104,0.45)] transition-colors hover:bg-[#0E9F5A]"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                {checkedQuery && (
                  <div
                    className={`mt-2.5 flex items-start gap-2 rounded-[8px] border px-3.5 py-2.5 text-xs font-medium shadow-2xs ${
                      matchedZone
                        ? 'border-[#A8EDCC] bg-white text-[#0E8A4D]'
                        : 'border-[#E5E8EC] bg-white text-[#45505E]'
                    }`}
                  >
                    <CheckCircle2
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        matchedZone ? 'text-[#10B468]' : 'text-[#8D9299]'
                      }`}
                    />
                    {matchedZone ? (
                      <span>
                        <strong>{matchedZone}</strong>՝ առաքումը գործում է ({deliveryDuration})։
                        Ստանդարտ՝ {formattedFee}, անվճար առաքում՝ {formattedThreshold}։
                      </span>
                    ) : (
                      <span>
                        «{checkedQuery}» բնակավայրի առաքման պայմանները ճշտվում են անհատապես
                        {phone ? (
                          <>
                            ՝{' '}
                            <a href={telHref} className="font-bold text-[#0E9F5A] hover:underline">
                              {phone}
                            </a>
                          </>
                        ) : null}
                        ։
                      </span>
                    )}
                  </div>
                )}
              </form>
            </div>

            {/* Right Photorealistic Delivery Van + Boxes + Arch */}
            <div className="lg:col-span-6">
              <DeliveryVanScene />
            </div>
          </div>
        </div>

        {/* 4-Column Trust Strip with Vertical Hairline Dividers */}
        <div className="border-y border-[#DFEFE6] bg-[#EAF7F0]">
          <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-[#CFE6D9]">
              {trustFeatures.map((item, idx) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className={`flex items-center gap-3.5 ${
                      idx === 0
                        ? 'lg:pr-6'
                        : idx === trustFeatures.length - 1
                          ? 'lg:pl-7'
                          : 'lg:px-7'
                    }`}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] bg-[#D8F1E3] text-[#0E9F5A]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-extrabold text-[#18222F]">{item.title}</p>
                      <p className="mt-0.5 text-xs leading-[1.45] text-[#5B6875]">{item.desc}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* === MAIN BODY SECTIONS === */}
      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-18">
        {/* OUR SERVICES (4 Vertical Tinted Cards) */}
        <RevealOnScroll as="section">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span
                aria-hidden="true"
                className="mb-3 block h-[2.5px] w-8 rounded-[6px] bg-[#10B468]"
              />
              <h2 className="text-[26px] font-extrabold tracking-[-0.025em] text-[#18222F] sm:text-[32px]">
                Մեր ծառայությունները
              </h2>
              <p className="mt-2 max-w-md text-[13.5px] leading-[1.6] text-[#5B6875] sm:text-sm">
                Առաջարկում ենք առաքման և սպասարկման հարմար տարբերակներ՝ հարմարեցված Ձեր
                կարիքներին։
              </p>
            </div>

            <Link
              to="/shop"
              className="inline-flex items-center gap-2 text-[13px] font-bold text-[#18222F] transition-colors hover:text-[#0E9F5A]"
            >
              <span>Ամբողջ տեսականին</span>
              <ArrowRight className="h-4 w-4 text-[#10B468]" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {serviceCards.map((card) => {
              const Icon = card.icon
              return (
                <div
                  key={card.title}
                  className="group flex flex-col justify-between rounded-[10px] bg-[#F3FAF6] p-6 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EAF7F0] hover:shadow-[0_14px_30px_-16px_rgba(16,120,72,0.18)] sm:p-7"
                >
                  <div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-[#DEF7E9] text-[#0E9F5A] transition-colors group-hover:bg-[#10B468] group-hover:text-white">
                      <Icon className="h-5 w-5" />
                    </span>

                    <h3 className="mt-6 text-[16.5px] font-extrabold tracking-[-0.01em] text-[#18222F]">
                      {card.title}
                    </h3>
                    <p className="mt-2.5 text-[13px] leading-[1.62] text-[#5B6875]">
                      {card.desc}
                    </p>
                  </div>

                  <div className="mt-6 pt-1">
                    {'to' in card && card.to ? (
                      <Link
                        to={card.to}
                        className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#18222F] transition-colors group-hover:text-[#0E9F5A]"
                      >
                        <span>{card.linkLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#10B468] transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    ) : (
                      <a
                        href={card.href}
                        className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#18222F] transition-colors group-hover:text-[#0E9F5A]"
                      >
                        <span>{card.linkLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#10B468] transition-transform group-hover:translate-x-0.5" />
                      </a>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </RevealOnScroll>

        {/* SPECIAL OFFER PROMO BANNER */}
        <RevealOnScroll
          as="section"
          className="mt-14 overflow-hidden rounded-[10px] bg-[#D6F5E5] sm:mt-16"
        >
          <div className="grid grid-cols-1 items-center lg:grid-cols-12">
            <div className="px-6 pt-8 pb-4 sm:px-10 sm:pt-10 sm:pb-6 lg:col-span-6 lg:py-11 lg:pr-4 lg:pl-12">
              <p className="text-[11.5px] font-bold tracking-[0.14em] text-[#18222F]/75 uppercase">
                Հատուկ առաջարկ
              </p>

              <h2 className="mt-2.5 text-[26px] font-extrabold leading-[1.13] tracking-[-0.025em] text-[#18222F] sm:text-[34px] lg:text-[38px]">
                {freeThreshold === 0 ? (
                  <>
                    Անվճար առաքում՝
                    <br />
                    բոլոր պատվերների համար
                  </>
                ) : (
                  <>
                    Անվճար առաքում՝
                    <br />
                    {formattedThreshold}
                  </>
                )}
              </h2>

              <p className="mt-3.5 max-w-md text-[13.5px] leading-[1.65] text-[#3B5246] sm:text-[14.5px]">
                Պատվիրեք այսօր և ստացեք թարմ մթերքների արագ ու խնամքով առաքում անմիջապես Ձեր
                դռան մոտ։
              </p>

              <div className="mt-6">
                <Link to="/shop" className="btn-primary px-6 py-3 text-sm">
                  <span>Սկսել գնումները</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
              </div>
            </div>

            <div className="flex items-end justify-end lg:col-span-6">
              <DeliveryPromoVisual />
            </div>
          </div>
        </RevealOnScroll>

        {/* WHY CHOOSE PLUSMINUS (4 Clean Columns) */}
        <RevealOnScroll as="section" className="mt-14 sm:mt-16">
          <span
            aria-hidden="true"
            className="mb-3 block h-[2.5px] w-8 rounded-[6px] bg-[#10B468]"
          />
          <h2 className="text-[26px] font-extrabold tracking-[-0.025em] text-[#18222F] sm:text-[32px]">
            Ինչո՞ւ ընտրել PlusMinus-ը
          </h2>

          <div className="mt-8 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {whyChooseItems.map((item) => {
              const Icon = item.icon
              return (
                <div key={item.title}>
                  <span className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-[#E6FCF1] text-[#0E9F5A]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-[15.5px] font-extrabold text-[#18222F]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-[1.6] text-[#5B6875]">{item.desc}</p>
                </div>
              )
            })}
          </div>
        </RevealOnScroll>

        {/* FAQ */}
        <div id="delivery-faq" className="mt-16 scroll-mt-36 sm:mt-20">
          <RevealOnScroll as="section">
            <DeliveryFaqSection
              phone={phone}
              workingHours={workingHours}
              deliveryFee={deliveryFee}
              freeThreshold={freeThreshold}
              deliveryDuration={deliveryDuration}
            />
          </RevealOnScroll>
        </div>
      </div>
    </div>
  )
}
