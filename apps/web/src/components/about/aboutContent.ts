import { getAboutImageUrl } from '~/lib/media'
import type { AboutInfo, StoreContact } from '~/types/shop'
import { extractBrandName } from '~/utils/brand'

const HERO_PRODUCE_IMAGE =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=85'

const SHOWCASE_BAKERY_IMAGE =
  'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=80'

const SHOWCASE_FRESH_IMAGE =
  'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=700&q=80'

const SHOWCASE_BASKET_IMAGE =
  'https://images.unsplash.com/photo-1543168256-418811576931?auto=format&fit=crop&w=700&q=80'

export const DEAL_CARD_IMAGE =
  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=240&q=80'

export interface AboutMetric {
  eyebrow: string
  value: string
  suffix: string
  description: string
}

export interface AboutPrinciple {
  number: string
  title: string
  description: string
}

export interface AboutShowcaseCard {
  src: string
  label: string
}

export interface AboutPageData {
  phone: string
  telHref: string | undefined
  heroEyebrow: string
  heroTitle: string
  showcaseCards: AboutShowcaseCard[]
  storyParagraphs: string[]
  metrics: AboutMetric[]
  philosophyEyebrow: string
  philosophyTitle: string
  philosophyDescription: string
  dealCardEyebrow: string
  dealCardTitle: string
  principles: AboutPrinciple[]
  ctaBadge: string
  ctaTitle: string
  ctaDescription: string
}

const DEFAULT_PARAGRAPHS = [
  'PlusMinus.am-ը ժամանակակից առցանց առևտրային հարթակ է, որի գործունեության հիմքում մատչելի, հասանելի և հարմարավետ գնումների կազմակերպումն է։',
  'Մեր նպատակն է սպառողներին առաջարկել ապրանքների ձեռքբերման պարզ և արդյունավետ հնարավորություն՝ համադրելով մատչելի գները, սպասարկման որակը և հաճախորդների կարիքներին համապատասխանող ծառայությունները։',
  'PlusMinus ընկերությունը հանդիսանում է մի շարք ընկերությունների պաշտոնական ներկայացուցիչը Արթիկ համայնքում։ Պաշտոնական համագործակցության և անմիջական ներկայացուցչության շնորհիվ մենք հնարավորություն ունենք մեր հաճախորդներին առաջարկելու ապրանքների առավել մատչելի գներ՝ բացառելով ավելորդ միջնորդավորված օղակները և ապահովելով շահավետ գնումների պայմաններ։',
]

const DEFAULT_PRINCIPLES: AboutPrinciple[] = [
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

function formatNumber(n: number) {
  return new Intl.NumberFormat('en-US').format(n)
}

export function buildAboutPageData(
  about: AboutInfo | null | undefined,
  contact: StoreContact | null,
): AboutPageData {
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

  const storyParagraphs = dbParagraphs.length > 0 ? dbParagraphs : DEFAULT_PARAGRAPHS
  const heroEyebrow = content?.eyebrow?.trim() || 'Մեր մասին'
  const heroTitle = about?.title?.trim() || ''
  const heroImage = getAboutImageUrl(about) || HERO_PRODUCE_IMAGE

  const defaultMetrics: AboutMetric[] = [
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

  const metrics: AboutMetric[] =
    content?.metrics && content.metrics.length > 0
      ? content.metrics.map((m, i) => {
          // Replace legacy 24/7 CMS metric entries with configured daily working hours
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

  const principles: AboutPrinciple[] =
    content?.principles && content.principles.length > 0
      ? content.principles.map((p, i) => ({
          number: p.number?.trim() || DEFAULT_PRINCIPLES[i]?.number || `0${i + 1}`,
          title: p.title?.trim() || DEFAULT_PRINCIPLES[i]?.title || '',
          description: p.description?.trim() || DEFAULT_PRINCIPLES[i]?.description || '',
        }))
      : DEFAULT_PRINCIPLES

  const philosophyEyebrow = content?.philosophyEyebrow?.trim() || 'Սպասարկման տարբերակներ'
  const philosophyTitle =
    content?.philosophyTitle?.trim() || `Ինչո՞ւ են ընտրում ${brandName}-ը`
  const philosophyDescription =
    content?.philosophyDescription?.trim() ||
    'Մենք կարևորում ենք ոչ միայն ապրանքների առաջարկը, այլև դրանց ձեռքբերման գործընթացի հարմարավետությունը։ Այդ նպատակով մեր հաճախորդներին առաջարկում ենք սպասարկման մի քանի տարբերակ՝'
  const dealCardEyebrow =
    content?.dealCardEyebrow !== undefined ? content.dealCardEyebrow.trim() : 'Օրվա հատուկ առաջարկ'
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

  const showcaseCards: AboutShowcaseCard[] = [
    { src: heroImage, label: 'Թարմ միրգ և բանջարեղեն' },
    { src: SHOWCASE_BAKERY_IMAGE, label: 'Թարմ հացաբուլկեղեն' },
    { src: SHOWCASE_FRESH_IMAGE, label: 'Ընտրված բնական մթերք' },
    { src: SHOWCASE_BASKET_IMAGE, label: 'Խնամքով հավաքված զամբյուղ' },
  ]

  return {
    phone,
    telHref,
    heroEyebrow,
    heroTitle,
    showcaseCards,
    storyParagraphs,
    metrics,
    philosophyEyebrow,
    philosophyTitle,
    philosophyDescription,
    dealCardEyebrow,
    dealCardTitle,
    principles,
    ctaBadge,
    ctaTitle,
    ctaDescription,
  }
}
