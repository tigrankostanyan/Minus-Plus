import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import { extractBrandName } from '~/utils/brand'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { getAboutImageUrl } from '~/lib/media'
import { fetchAboutSettings } from '~/services/productService'
import { buildCanonicalUrl } from '~/utils/canonical'

const PAGE_TITLE = 'Մեր մասին | Plus-Minus Առցանց Սուպերմարկետ'
const PAGE_DESCRIPTION =
  '«Plus-Minus» Առցանց Սուպերմարկետ՝ ամենօրյա թարմ մթերքներ, կաթնամթերք, միրգ-բանջարեղեն և արագ առաքում Ք. Արթիկում ու հարակից համայնքներում։'

const HERO_PRODUCE_IMAGE =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=85'

const SHOWCASE_BAKERY_IMAGE =
  'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=80'

const SHOWCASE_FRESH_IMAGE =
  'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=700&q=80'

const SHOWCASE_BASKET_IMAGE =
  'https://images.unsplash.com/photo-1543168256-418811576931?auto=format&fit=crop&w=700&q=80'

const DEAL_CARD_IMAGE =
  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=240&q=80'

export const Route = createFileRoute('/about')({
  loader: () => fetchAboutSettings(),
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: 'description', content: PAGE_DESCRIPTION },
      { property: 'og:title', content: PAGE_TITLE },
      { property: 'og:description', content: PAGE_DESCRIPTION },
    ],
    links: [{ rel: 'canonical', href: buildCanonicalUrl('/about') }],
  }),
  component: AboutPage,
})

function formatNumber(n: number) {
  return new Intl.NumberFormat('en-US').format(n)
}

function AboutPage() {
  const about = Route.useLoaderData()
  const { contact } = useStoreConfig()

  const brandName = extractBrandName(contact?.companyName)
  const phone = contact?.phone?.trim() || ''
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined
  const defaultDistrict = contact?.defaultDeliveryDistrict?.trim() || 'Արթիկ'
  const freeThreshold = contact?.freeDeliveryThreshold || 10000
  const formattedThreshold = formatNumber(freeThreshold)
  const rawWorkingHours = contact?.workingHours?.daily?.trim() || '09:00–23:00'
  const workingHoursDisplay = rawWorkingHours.replace(/\s*[-–—]\s*/, '–')

  const content = about?.content ?? null

  const dbParagraphs = (about?.description || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)

  const defaultParagraphs = [
    'PlusMinus.am-ը ժամանակակից առցանց առևտրային հարթակ է, որի գործունեության հիմքում մատչելի, հասանելի և հարմարավետ գնումների կազմակերպումն է։',
    'Մեր նպատակն է սպառողներին առաջարկել ապրանքների ձեռքբերման պարզ և արդյունավետ հնարավորություն՝ համադրելով մատչելի գները, սպասարկման որակը և հաճախորդների կարիքներին համապատասխանող ծառայությունները։',
    'PlusMinus ընկերությունը հանդիսանում է մի շարք ընկերությունների պաշտոնական ներկայացուցիչը Արթիկ համայնքում։ Պաշտոնական համագործակցության և անմիջական ներկայացուցչության շնորհիվ մենք հնարավորություն ունենք մեր հաճախորդներին առաջարկելու ապրանքների առավել մատչելի գներ՝ բացառելով ավելորդ միջնորդավորված օղակները և ապահովելով շահավետ գնումների պայմաններ։',
  ]

  const storyParagraphs = dbParagraphs.length > 0 ? dbParagraphs : defaultParagraphs
  const heroEyebrow = content?.eyebrow?.trim() || 'Մեր մասին'
  const heroTitle = about?.title?.trim() || ''
  const heroImage = getAboutImageUrl(about) || HERO_PRODUCE_IMAGE

  const defaultMetrics = [
    {
      eyebrow: 'ՏԵՍԱԿԱՆԻ',
      value: '2,500',
      suffix: '+',
      description:
        'Ամենօրյա թարմ մթերքներ՝ կաթնամթերքից ու մսամթերքից մինչև օրգանական միրգ և բանջարեղեն։',
    },
    {
      eyebrow: 'ԱՆՎՃԱՐ ԱՌԱՔՈՒՄ',
      value: formattedThreshold,
      suffix: ' ֏',
      description: `Անվճար առաքում՝ ${formattedThreshold} ֏ և ավելի արժեքով պատվերների դեպքում՝ ${defaultDistrict}-ում և հարակից համայնքներում։`,
    },
    {
      eyebrow: 'ԱՇԽԱՏԱՆՔԱՅԻՆ ԺԱՄԵՐ',
      value: workingHoursDisplay,
      suffix: '',
      description:
        'Ամենօրյա աջակցություն և պատվերների ճշգրիտ հավաքագրում՝ մեր թիմի անմիջական վերահսկողությամբ։',
    },
  ]

  const metrics =
    content?.metrics && content.metrics.length > 0
      ? content.metrics.map((m, i) => {
          const isLegacy247 = m.value?.trim() === '24' && m.suffix?.trim() === '/7'
          if (isLegacy247) {
            return {
              eyebrow:
                m.eyebrow?.trim() && m.eyebrow.trim() !== 'ՀՈԳԱՏԱՐՈՒԹՅՈՒՆ'
                  ? m.eyebrow.trim()
                  : 'ԱՇԽԱՏԱՆՔԱՅԻՆ ԺԱՄԵՐ',
              value: workingHoursDisplay,
              suffix: '',
              description: m.description?.trim() || defaultMetrics[i]?.description || '',
            }
          }
          return {
            eyebrow: m.eyebrow?.trim() || defaultMetrics[i]?.eyebrow || '',
            value: m.value?.trim() || defaultMetrics[i]?.value || '',
            suffix: m.suffix ?? defaultMetrics[i]?.suffix ?? '',
            description: m.description?.trim() || defaultMetrics[i]?.description || '',
          }
        })
      : defaultMetrics

  const defaultPrinciples = [
    {
      number: '01',
      title: 'Առցանց գնումներ',
      description:
        'Մեր կայքի միջոցով կարող եք ծանոթանալ առաջարկվող ապրանքատեսականուն և կատարել գնումներ՝ առանց խանութ այցելելու անհրաժեշտության։',
    },
    {
      number: '02',
      title: 'Առաքման ծառայություն',
      description:
        'Կազմակերպում ենք պատվերների առաքում՝ ապահովելով ապրանքների հասանելիությունը հաճախորդի համար հարմար պայմաններով։',
    },
    {
      number: '03',
      title: 'Անհատական պատվերներ',
      description:
        'Եթե փնտրում եք ապրանք, որը տվյալ պահին ներկայացված չէ մեր կայքում, կարող եք դիմել մեզ։ Մենք պատրաստ ենք կազմակերպել Ձեր նախընտրած ապրանքի ձեռքբերումը։',
    },
    {
      number: '04',
      title: 'Պատվերի ստացում խանութից',
      description:
        'Ձեր պատվիրած ապրանքը կարող եք ստանալ մեր խանութից՝ Ձեզ հարմար ցանկացած ժամի՝ նախապես համաձայնեցնելով պատվերի պատրաստ լինելը և ստացման պայմանները։',
    },
  ]

  const principles =
    content?.principles && content.principles.length > 0
      ? content.principles.map((p, i) => ({
          number: p.number?.trim() || defaultPrinciples[i]?.number || `0${i + 1}`,
          title: p.title?.trim() || defaultPrinciples[i]?.title || '',
          description: p.description?.trim() || defaultPrinciples[i]?.description || '',
        }))
      : defaultPrinciples

  const philosophyEyebrow = content?.philosophyEyebrow?.trim() || 'Սպասարկման տարբերակներ'
  const philosophyTitle =
    content?.philosophyTitle?.trim() || `Ինչո՞ւ են ընտրում ${brandName}-ը`
  const philosophyDescription =
    content?.philosophyDescription?.trim() ||
    'Մենք կարևորում ենք ոչ միայն ապրանքների առաջարկը, այլև դրանց ձեռքբերման գործընթացի հարմարավետությունը։ Այդ նպատակով մեր հաճախորդներին առաջարկում ենք սպասարկման մի քանի տարբերակ՝'
  const dealCardEyebrow =
    content?.dealCardEyebrow !== undefined
      ? content.dealCardEyebrow.trim()
      : 'Օրվա հատուկ առաջարկ'
  const dealCardTitle =
    content?.dealCardTitle !== undefined
      ? content.dealCardTitle.trim()
      : 'Մինչև 50% զեղչ առաջին պատվերի դեպքում'

  const ctaBadge = content?.ctaBadge?.trim() || 'Մեր սկզբունքները և նպատակը'
  const ctaTitle =
    content?.ctaTitle?.trim() || 'PlusMinus.am – Գները՝ մինուս, խնայողությունը՝ պլյուս։'
  const ctaDescription =
    content?.ctaDescription !== undefined
      ? content.ctaDescription.trim()
      : 'Մենք հետևողական ենք մեր գործունեության հիմնական սկզբունքներին՝ մատչելի գներ, պատասխանատու սպասարկում, հաճախորդի պահանջների նկատմամբ անհատական մոտեցում և համագործակցության վստահելի պայմաններ։ PlusMinus-ի նպատակն է ձևավորել առևտրի ժամանակակից մշակույթ, որտեղ գնումների հասանելիությունը, ժամանակի խնայողությունն ու մատչելիությունը դառնում են առաջնահերթություն։'

  const showcaseCards = [
    { src: heroImage, label: 'Թարմ միրգ և բանջարեղեն' },
    { src: SHOWCASE_BAKERY_IMAGE, label: 'Թարմ հացաբուլկեղեն' },
    { src: SHOWCASE_FRESH_IMAGE, label: 'Ընտրված բնական մթերք' },
    { src: SHOWCASE_BASKET_IMAGE, label: 'Խնամքով հավաքված զամբյուղ' },
  ]

  return (
    <div className="bg-white">
      {/* === FULL-BLEED CURVED WAVE HERO BANNER === */}
      <section className="soft-reveal relative w-full overflow-hidden bg-white pt-10 pb-6 sm:pt-14 sm:pb-8 lg:pt-16">
        {/* Soft glowing side-wave mint-emerald backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[76%] sm:h-[78%]"
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_75%_at_50%_18%,#ffffff_0%,rgba(255,255,255,0.92)_42%,rgba(214,247,230,0.72)_78%,rgba(167,243,208,0.88)_100%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(110,231,183,0.45)_0%,rgba(255,255,255,0)_26%,rgba(255,255,255,0)_74%,rgba(110,231,183,0.45)_100%)]" />
          <svg
            viewBox="0 0 1440 100"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 h-14 w-full sm:h-20"
            aria-hidden="true"
          >
            <path d="M0,38 C320,96 1120,96 1440,30 L1440,100 L0,100 Z" fill="#ffffff" />
          </svg>
        </div>

        <div className="relative mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          {/* Centered Editorial Title + Subtle Floating Accents */}
          <div className="relative mx-auto max-w-2xl text-center">
            {/* Left decorative accents */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block"
            >
              <span className="absolute top-6 left-2 h-3 w-3 rounded-full border-2 border-[#18222F] md:left-6" />
              <span className="absolute top-1 left-9 h-1.5 w-1.5 rounded-full bg-[#10B468]/70 md:left-14" />
              <span className="absolute top-10 left-0 h-1.5 w-1.5 rounded-full bg-[#34D399]/80 md:left-2" />
              <span className="absolute top-14 left-5 h-2 w-2 rounded-full bg-[#10B468]/45 md:left-9" />
              <span className="absolute top-4 -left-2 h-1.5 w-1.5 rounded-full bg-[#0E9F5A]/50 md:left-1" />
            </div>

            {/* Right decorative accents */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block"
            >
              <svg
                viewBox="0 0 24 24"
                className="absolute -top-1 right-10 h-6 w-6 text-[#18222F] md:right-14"
                fill="currentColor"
              >
                <path d="M12 1C12.7 7.4 16.6 11.3 23 12C16.6 12.7 12.7 16.6 12 23C11.3 16.6 7.4 12.7 1 12C7.4 11.3 11.3 7.4 12 1Z" />
              </svg>
              <span className="absolute top-8 right-2 h-3.5 w-3.5 rounded-full border-2 border-[#10B468] md:right-4" />
              <span className="absolute top-15 right-8 h-2.5 w-2.5 rounded-full border-2 border-[#34D399] md:right-10" />
              <span className="absolute top-18 right-0 h-1.5 w-1.5 rounded-full bg-[#0E9F5A]/60" />
            </div>

            <h1 className="text-[36px] font-extrabold leading-none tracking-[-0.03em] text-[#18222F] sm:text-[46px] lg:text-[52px]">
              {heroEyebrow}
            </h1>

            <svg
              viewBox="0 0 220 18"
              fill="none"
              aria-hidden="true"
              className="mx-auto mt-2.5 h-4 w-[180px] sm:w-[220px]"
            >
              <path
                d="M8 14 C68 3, 152 3, 212 12"
                stroke="#10B468"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>

            <p className="mx-auto mt-4 max-w-xl text-[14.5px] font-medium leading-[1.68] text-[#3E4C59] sm:text-[16px]">
              {heroTitle || 'PlusMinus.am – Գները՝ մինուս, խնայողությունը՝ պլյուս։'}
            </p>
          </div>

          {/* 4 Overlapping Showcase Photo Cards */}
          <div className="mt-9 grid grid-cols-2 gap-3.5 sm:mt-11 sm:gap-5 lg:grid-cols-4">
            {showcaseCards.map((card, idx) => (
              <div
                key={card.label}
                className="group relative aspect-[16/10] overflow-hidden rounded-[10px] border-2 border-white bg-[#F3FAF6] shadow-[0_16px_34px_-14px_rgba(16,45,32,0.24)]"
              >
                <img
                  src={card.src}
                  alt={card.label}
                  width={700}
                  height={440}
                  decoding="async"
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F1F18]/75 via-[#0F1F18]/25 to-transparent px-3.5 pt-8 pb-3">
                  <span className="text-xs font-bold text-white sm:text-[13px]">{card.label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* === MAIN BODY CONTAINER === */}
      <div className="mx-auto max-w-[1320px] px-4 pt-8 pb-12 sm:px-6 sm:pt-12 sm:pb-16 lg:px-8">
        {/* Story + Metrics Split Band */}
        <RevealOnScroll
          as="section"
          aria-label="Մեր պատմությունը և ցուցանիշները"
          className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12"
        >
          <div className="space-y-5 lg:col-span-7">
            <p className="text-[11px] font-bold tracking-[0.14em] text-[#0E9F5A] uppercase">
              Մեր պատմությունը
            </p>
            <div className="space-y-4 text-[14.5px] leading-[1.78] text-[#45505E] sm:text-[15.5px]">
              {storyParagraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/shop" className="btn-primary gap-2 px-6 py-3 text-sm">
                <span>Բացահայտել տեսականին</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
              <a
                href="#how-we-work"
                className="inline-flex items-center px-2 py-2 text-sm font-bold text-[#18222F] transition-colors hover:text-[#0E9F5A]"
              >
                Ինչպես ենք աշխատում
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="divide-y divide-[#E5ECE8] rounded-[10px] border border-[#E5ECE8] bg-[#FAFDFB] px-6 py-2">
              {metrics.map((metric, idx) => (
                <div key={`${metric.eyebrow}-${idx}`} className="space-y-1.5 py-5">
                  <p className="text-[11px] font-bold tracking-[0.14em] text-[#7D8C95] uppercase">
                    {metric.eyebrow}
                  </p>
                  <p className="text-3xl font-extrabold tracking-[-0.03em] text-[#18222F] tabular-nums sm:text-[38px]">
                    {metric.value}
                    <span className="text-[#10B468]">{metric.suffix}</span>
                  </p>
                  <p className="text-xs leading-relaxed text-[#5A6A73] sm:text-[13.5px]">
                    {metric.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </RevealOnScroll>

      <div id="how-we-work" className="mt-14 scroll-mt-24 sm:mt-20">
        <RevealOnScroll as="section" aria-labelledby="about-philosophy-heading">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#0E9F5A] uppercase">
                {philosophyEyebrow}
              </p>
              <h2
                id="about-philosophy-heading"
                className="mt-3 text-2xl font-extrabold leading-[1.18] tracking-[-0.02em] text-[#17252D] sm:text-4xl"
              >
                {philosophyTitle}
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[#53626B] sm:text-[15px]">
                {philosophyDescription}
              </p>

              {dealCardTitle && (
                <Link
                  to="/shop"
                  search={{ tab: 'deals' }}
                  className="group mt-7 flex items-center gap-3.5 rounded-[10px] border border-[#F1E2C6] bg-[#FDF5E6] p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E5CF9F] hover:shadow-[0_12px_26px_-14px_rgba(145,105,35,0.28)]"
                >
                  <img
                    src={DEAL_CARD_IMAGE}
                    alt={dealCardEyebrow || dealCardTitle}
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="h-12 w-12 shrink-0 rounded-[8px] border border-white object-cover shadow-xs"
                  />
                  <div className="min-w-0">
                    {dealCardEyebrow && (
                      <p className="text-[11px] font-bold text-[#0E9F5A]">{dealCardEyebrow}</p>
                    )}
                    <p className="mt-0.5 text-xs font-extrabold leading-snug text-[#1A2433] transition-colors group-hover:text-[#0E9F5A] sm:text-[13px]">
                      {dealCardTitle}
                    </p>
                  </div>
                </Link>
              )}
            </div>

            <div className="divide-y divide-[#E9EEEC] lg:col-span-7">
              {principles.map((item) => (
                <div
                  key={item.number}
                  className="flex items-start gap-5 py-7 first:pt-0 last:pb-0 sm:gap-7 sm:py-9"
                >
                  <span className="mt-1 shrink-0 font-mono text-sm font-extrabold tracking-wider text-[#1FD37F] sm:text-base">
                    {item.number}
                  </span>
                  <div className="space-y-2.5">
                    <h3 className="text-lg font-extrabold tracking-[-0.015em] text-[#17252D] sm:text-[22px]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-[1.75] text-[#53626B] sm:text-[15px]">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </RevealOnScroll>
      </div>

      <RevealOnScroll
        as="section"
        aria-labelledby="about-cta-heading"
        className="relative mt-16 overflow-hidden rounded-[10px] border border-[#F1E2C6] bg-gradient-to-r from-[#FDF4E3] via-[#FBF1DF] to-[#F8E9CE] p-7 sm:mt-20 sm:p-10 lg:p-12"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -bottom-24 h-64 w-64 rounded-full bg-[#F3D9A6]/45 blur-2xl"
        />

        <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
          <div className="max-w-xl space-y-3.5">
            <span className="inline-block rounded-[6px] bg-[#F0DDB8] px-3 py-1 text-[11px] font-bold text-[#4A3E1E]">
              {ctaBadge}
            </span>

            <h2
              id="about-cta-heading"
              className="text-2xl font-extrabold leading-[1.2] tracking-[-0.02em] text-[#1A2433] sm:text-3xl lg:text-[34px]"
            >
              {ctaTitle}
            </h2>

            <p className="text-sm leading-relaxed text-[#4F5D57] sm:text-[15px]">
              {ctaDescription ? (
                ctaDescription
              ) : (
                <>
                  Հարցերի դեպքում մեր օպերատորները սիրով կօգնեն ձեզ
                  {phone ? (
                    <>
                      {' '}
                      <a
                        href={telHref}
                        className="font-extrabold text-[#17252D] underline decoration-[#1FD37F] decoration-2 underline-offset-4 transition-colors hover:text-[#0E9F5A]"
                      >
                        {phone}
                      </a>{' '}
                      հեռախոսահամարով։
                    </>
                  ) : (
                    '։'
                  )}
                </>
              )}
            </p>
          </div>

          <div className="shrink-0">
            <Link to="/shop" className="btn-primary gap-2 px-7 py-3.5 text-sm sm:text-[15px]">
              <span>Սկսել գնումները</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </div>
      </RevealOnScroll>
      </div>
    </div>
  )
}
