import { getAboutImageUrl, getCategoryImageUrl, getSubcategoryImageUrl } from '~/lib/media'
import type { AboutInfo, Category, StoreContact } from '~/types/shop'
import {
  getDeliveryFeePerKm,
  getFreeDeliveryMaxKm,
  getMaxDeliveryDistanceKm,
} from '~/utils/deliveryDistance'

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
  'PlusMinus.am-ը ժամանակակից օնլայն առևտրային հարթակ է, որը ստեղծվել է մեկ պարզ նպատակով՝ դարձնել առօրյա գնումներն առավել մատչելի, արագ և հարմարավետ։',
  'Մեզ մոտ դուք կգտնեք առաջին անհրաժեշտության ապրանքների լայն տեսականի՝ շուկայականից զգալիորեն ցածր գներով։',
]

const DEFAULT_PRINCIPLES: AboutPrinciple[] = [
  {
    number: '01',
    title: 'Մատչելի գներ առանց միջնորդների',
    description:
      'Մենք համագործակցում ենք անմիջապես արտադրողների և խոշոր ներմուծողների հետ, ինչպես նաև հանդիսանում ենք մի շարք ընկերությունների պաշտոնական ներկայացուցիչը Արթիկ համայնքում։ Սա թույլ է տալիս մեր հաճախորդներին առաջարկել լավագույն գնային պայմանները և երաշխավորված որակ։',
  },
  {
    number: '02',
    title: 'Առաքման հարմարավետ ծառայություն',
    description:
      'Պատվիրեք ձեզ անհրաժեշտ ապրանքներն առցանց՝ հաշված րոպեների ընթացքում, և մենք արագ կառաքենք դրանք ձեր նշված հասցեով։',
  },
  {
    number: '03',
    title: '«Պատվիրիր օնլայն, վերցրու խանութից» (Click & Collect)',
    description:
      'Չե՞ք ցանկանում հերթ կանգնել կամ ժամանակ ծախսել խանութում փնտրտուքների վրա։ Պարզապես ընտրեք ձեր նախընտրած ապրանքները կայքում, իսկ մենք նախօրոք կհավաքենք և կպատրաստենք ձեր պատվերը։ Դուք կարող եք մոտենալ մեր խանութ ձեզ հարմար ցանկացած ժամի և առանց սպասելու վերցնել պատրաստի փաթեթը։',
  },
]

function formatNumber(n: number) {
  return new Intl.NumberFormat('en-US').format(n)
}

function buildShowcaseCards(
  about: AboutInfo | null | undefined,
  categories: Category[],
): AboutShowcaseCard[] {
  const cards: AboutShowcaseCard[] = []
  const seen = new Set<string>()
  const pushCard = (src: string | null | undefined, label: string) => {
    const cleanSrc = typeof src === 'string' ? src.trim() : ''
    const cleanLabel = label.trim()
    if (!cleanSrc || !cleanLabel || seen.has(cleanSrc)) return
    seen.add(cleanSrc)
    cards.push({ src: cleanSrc, label: cleanLabel })
  }

  const uploadedHero = getAboutImageUrl(about)
  if (uploadedHero) {
    pushCard(uploadedHero, about?.content?.eyebrow?.trim() || 'Plus-Minus')
  }

  const publishedCategories = categories.filter((c) => c.itemCount > 0)
  for (const cat of publishedCategories) {
    if (cards.length >= 4) break
    pushCard(getCategoryImageUrl(cat.files, 'large') || getCategoryImageUrl(cat.files, 'small'), cat.name)
  }
  for (const cat of publishedCategories) {
    for (const sub of cat.subcategories ?? []) {
      if (cards.length >= 4) break
      if (sub.itemCount <= 0) continue
      pushCard(
        getSubcategoryImageUrl(sub.files, 'large') || getSubcategoryImageUrl(sub.files, 'small'),
        sub.name,
      )
    }
    if (cards.length >= 4) break
  }

  return cards.slice(0, 4)
}

export function buildAboutPageData(
  about: AboutInfo | null | undefined,
  contact: StoreContact | null,
  categories: Category[] = [],
): AboutPageData {
  const phone = contact?.phone?.trim() || ''
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined
  const defaultDistrict = contact?.defaultDeliveryDistrict?.trim() || 'Արթիկ'
  const deliveryDuration =
    contact?.deliveryDuration?.trim() ||
    contact?.workingHours?.deliveryDuration?.trim() ||
    '35-50 րոպե'
  const freeThreshold = Math.max(0, Number(contact?.freeDeliveryThreshold ?? 0))
  const freeMaxKm = getFreeDeliveryMaxKm(contact)
  const feePerKm = getDeliveryFeePerKm(contact)
  const maxDistanceKm = getMaxDeliveryDistanceKm(contact)
  const formattedThreshold = formatNumber(freeThreshold)
  const formattedPerKm = formatNumber(feePerKm)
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

  const defaultMetrics: AboutMetric[] = [
    {
      eyebrow: 'ԱՐԱԳ ԱՌԱՔՈՒՄ',
      value: deliveryDuration,
      suffix: '',
      description: `Պատվերների արագ հավաքագրում և առաքում՝ ${defaultDistrict}-ում և հարակից համայնքներում։`,
    },
    freeThreshold > 0
      ? {
          eyebrow: 'ԱՆՎՃԱՐ ԱՌԱՔՈՒՄ',
          value: formattedThreshold,
          suffix: ' ֏',
          description: `Անվճար առաքում՝ ${formattedThreshold} ֏ և ավելի արժեքով պատվերների դեպքում${freeMaxKm ? ` (մինչև ${freeMaxKm} կմ)` : ''}։`,
        }
      : {
          eyebrow: 'ԱՌԱՔՈՒՄ ԸՍՏ ԿՄ-Ի',
          value: formattedPerKm,
          suffix: ' ֏/կմ',
          description: `Թափանցիկ հաշվարկ՝ ըստ քարտեզի ճանապարհային հեռավորության (մինչև ${maxDistanceKm} կմ)։`,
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
          const val = m.value?.trim() || ''
          const suf = m.suffix?.trim() || ''
          const desc = m.description?.trim() || ''
          // Replace unverified legacy 2,500+ food assortment metric with verified delivery metric
          const isLegacy2500 =
            (val.replace(/[,.\s]/g, '') === '2500' && suf === '+') ||
            /կաթնամթերքից ու մսամթերքից|օրգանական միրգ և բանջարեղեն/.test(desc)
          if (isLegacy2500) {
            return defaultMetrics[0]
          }
          // Replace legacy 24/7 CMS metric entries with configured daily working hours
          const isLegacy247 = val === '24' && suf === '/7'
          if (isLegacy247) {
            return {
              eyebrow:
                m.eyebrow?.trim() && m.eyebrow.trim() !== 'ՀՈԳԱՏԱՐՈՒԹՅՈՒՆ'
                  ? m.eyebrow.trim()
                  : 'ԱՇԽԱՏԱՆՔԱՅԻՆ ԺԱՄԵՐ',
              value: workingHoursDisplay,
              suffix: '',
              description: desc || defaultMetrics[i]?.description || '',
            }
          }
          return {
            eyebrow: m.eyebrow?.trim() || defaultMetrics[i]?.eyebrow || '',
            value: val || defaultMetrics[i]?.value || '',
            suffix: m.suffix ?? defaultMetrics[i]?.suffix ?? '',
            description: desc || defaultMetrics[i]?.description || '',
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

  const philosophyEyebrow = content?.philosophyEyebrow?.trim() || 'Մեր առավելությունները'
  const philosophyTitle = content?.philosophyTitle?.trim() || 'Ինչո՞ւ ընտրել մեզ'
  const philosophyDescription =
    content?.philosophyDescription?.trim() ||
    'Մենք հետևողական ենք մեր գործունեության հիմնական սկզբունքներին՝ մատչելի գներ, պատասխանատու սպասարկում, հաճախորդի պահանջների նկատմամբ անհատական մոտեցում և համագործակցության վստահելի պայմաններ։'
  const dealCardEyebrow =
    content?.dealCardEyebrow !== undefined ? content.dealCardEyebrow.trim() : ''
  const dealCardTitle =
    content?.dealCardTitle !== undefined ? content.dealCardTitle.trim() : ''

  const ctaBadge = content?.ctaBadge?.trim() || 'Մեր նպատակը'
  const ctaTitle =
    content?.ctaTitle?.trim() || 'PlusMinus.am – Գները՝ մինուս, խնայողությունը՝ պլյուս։'
  const ctaDescription =
    content?.ctaDescription !== undefined
      ? content.ctaDescription.trim()
      : 'PlusMinus-ի նպատակն է ձևավորել առևտրի ժամանակակից մշակույթ, որտեղ գնումների հասանելիությունը, ժամանակի խնայողությունն ու մատչելիությունը դառնում են առաջնահերթություն։'

  const showcaseCards = buildShowcaseCards(about, categories)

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
