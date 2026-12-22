import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import { InfoPageHeaderBar } from '~/components/info/InfoPageHeaderBar'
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
      description: `Սկսած ${formattedThreshold} դրամ պատվերից առաքումը ${defaultDistrict}-ում և հարակից համայնքներում իրականացվում է անվճար։`,
    },
    {
      eyebrow: 'ՀՈԳԱՏԱՐՈՒԹՅՈՒՆ',
      value: '24',
      suffix: '/7',
      description:
        'Ամենօրյա աջակցություն և պատվերների ճշգրիտ հավաքագրում՝ մեր թիմի անմիջական վերահսկողությամբ։',
    },
  ]

  const metrics =
    content?.metrics && content.metrics.length > 0
      ? content.metrics.map((m, i) => ({
          eyebrow: m.eyebrow?.trim() || defaultMetrics[i]?.eyebrow || '',
          value: m.value?.trim() || defaultMetrics[i]?.value || '',
          suffix: m.suffix ?? defaultMetrics[i]?.suffix ?? '',
          description: m.description?.trim() || defaultMetrics[i]?.description || '',
        }))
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

  return (
    <div className="container-pm py-5 sm:py-8 lg:py-10">
      <InfoPageHeaderBar active="about" />

      <section className="soft-reveal mt-8 sm:mt-10 lg:mt-12">
        <div className="max-w-4xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.14em] text-[#0E9F5A] uppercase">
            <span className="h-2 w-2 rounded-full bg-[#1FD37F]" aria-hidden="true" />
            <span>{heroEyebrow}</span>
          </div>

          <h1 className="mt-4 text-[26px] font-extrabold leading-[1.12] tracking-[-0.025em] text-[#17252D] min-[360px]:text-[30px] sm:text-5xl lg:text-[54px]">
            {heroTitle ? (
              heroTitle
            ) : (
              <>
                PlusMinus.am – Գները՝ <span className="text-[#1FD37F]">մինուս</span>, խնայողությունը՝{' '}
                <span className="text-[#1FD37F]">պլյուս</span>։
              </>
            )}
          </h1>
        </div>

        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:mt-12 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-between space-y-6 lg:col-span-5 lg:pt-2">
            <div className="space-y-4 text-[14.5px] leading-[1.75] text-[#4A5962] sm:text-[15.5px]">
              {storyParagraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/shop" className="btn-primary gap-2 px-6 py-3.5 text-sm">
                <span>Բացահայտել տեսականին</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
              <a
                href="#how-we-work"
                className="inline-flex items-center px-2 py-2 text-sm font-bold text-[#253D4E] transition-colors hover:text-[#0E9F5A]"
              >
                Ինչպես ենք աշխատում
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-[26px] border border-[#E6ECE9] bg-[#F4F8F6] shadow-[0_24px_56px_-24px_rgba(20,45,35,0.22)]">
              <img
                src={heroImage}
                alt={heroTitle || 'Թարմ միրգ և բանջարեղեն'}
                width={1200}
                height={760}
                decoding="async"
                className="h-[300px] w-full object-cover sm:h-[380px] lg:h-[430px]"
              />

              <div className="absolute inset-x-3.5 bottom-3.5 rounded-2xl border border-white/80 bg-white/95 p-3.5 shadow-[0_14px_34px_-12px_rgba(16,38,28,0.28)] backdrop-blur-md sm:inset-x-5 sm:bottom-5 sm:p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:divide-x sm:divide-[#EAEFEC]">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7FCF2] text-[#0E9F5A]">
                      <CheckCircle2 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#64747D]">
                        Ամենօրյա վերահսկողություն
                      </p>
                      <p className="truncate text-xs font-extrabold text-[#17252D] sm:text-[13px]">
                        100% ստուգված թարմություն
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center sm:pl-5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#64747D]">Անվճար առաքում</p>
                      <p className="truncate text-xs font-extrabold text-[#0E9F5A] sm:text-[13px]">
                        {formattedThreshold} ֏-ից ավելի
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <RevealOnScroll
        as="section"
        aria-label="Մեր ցուցանիշները"
        className="mt-14 border-y border-[#E9EEEC] py-10 sm:mt-20 sm:py-12 lg:py-14"
      >
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
          {metrics.map((metric, idx) => (
            <div key={`${metric.eyebrow}-${idx}`} className="space-y-2.5">
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#7D8C95] uppercase">
                {metric.eyebrow}
              </p>
              <p className="text-4xl font-extrabold tracking-[-0.03em] text-[#17252D] tabular-nums sm:text-[44px]">
                {metric.value}
                <span className="text-[#1FD37F]">{metric.suffix}</span>
              </p>
              <p className="max-w-xs text-xs leading-relaxed text-[#5A6A73] sm:text-[13.5px]">
                {metric.description}
              </p>
            </div>
          ))}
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
                  className="group mt-7 flex items-center gap-3.5 rounded-2xl border border-[#F1E2C6] bg-[#FDF5E6] p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E5CF9F] hover:shadow-[0_12px_26px_-14px_rgba(145,105,35,0.28)]"
                >
                  <img
                    src={DEAL_CARD_IMAGE}
                    alt={dealCardEyebrow || dealCardTitle}
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="h-12 w-12 shrink-0 rounded-full border-2 border-white object-cover shadow-xs"
                  />
                  <div className="min-w-0">
                    {dealCardEyebrow && (
                      <p className="text-[11px] font-bold text-[#0E9F5A]">{dealCardEyebrow}</p>
                    )}
                    <p className="mt-0.5 text-xs font-extrabold leading-snug text-[#17252D] transition-colors group-hover:text-[#0E9F5A] sm:text-[13px]">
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
        className="relative mt-16 overflow-hidden rounded-[28px] border border-[#F1E2C6] bg-gradient-to-r from-[#FDF4E3] via-[#FBF1DF] to-[#F8E9CE] p-7 sm:mt-20 sm:p-10 lg:p-12"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -bottom-24 h-64 w-64 rounded-full bg-[#F3D9A6]/45 blur-2xl"
        />

        <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
          <div className="max-w-xl space-y-3.5">
            <span className="inline-block rounded-full bg-[#F0DDB8] px-3.5 py-1 text-[11px] font-bold text-[#4A3E1E]">
              {ctaBadge}
            </span>

            <h2
              id="about-cta-heading"
              className="text-2xl font-extrabold leading-[1.2] tracking-[-0.02em] text-[#17252D] sm:text-3xl lg:text-[34px]"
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
  )
}
