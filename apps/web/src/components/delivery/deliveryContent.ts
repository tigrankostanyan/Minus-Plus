import {
  BadgePercent,
  Clock,
  CreditCard,
  Headphones,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { FaqItem, StoreContact } from '~/types/shop'
import {
  getDeliveryFeePerKm,
  getFreeDeliveryMaxKm,
  getMaxDeliveryDistanceKm,
} from '~/utils/deliveryDistance'
import { matchServedZone, normalizeDeliveryConfig } from '~/utils/deliveryZones'
import { serializeJsonLd } from '~/utils/safeHtml'

export interface DeliveryFeatureItem {
  icon: LucideIcon
  title: string
  desc: string
}

export type DeliveryServiceCard = DeliveryFeatureItem & {
  linkLabel: string
} & ({ to: '/shop' | '/contact'; href?: never } | { href: string; to?: never })

export interface DeliveryPageData {
  phone: string
  telHref: string | undefined
  workingHours: string
  deliveryDuration: string
  defaultDistrict: string
  feePerKm: number
  maxDistanceKm: number
  freeThreshold: number
  freeMaxKm: number | null
  zones: string[]
  formattedPerKm: string
  formattedThreshold: string
  freeClause: string
  trustFeatures: DeliveryFeatureItem[]
  serviceCards: DeliveryServiceCard[]
  whyChooseItems: DeliveryFeatureItem[]
  faqJsonLd: string | null
}

export function findMatchingDeliveryZone(zones: string[], query: string | null): string | null {
  return matchServedZone(query, zones)
}

export function buildDeliveryPageData(
  contact: StoreContact | null,
  faqs: FaqItem[] = [],
): DeliveryPageData {
  const config = normalizeDeliveryConfig(contact)
  const phone = config.phone
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined
  const workingHours = contact?.workingHours?.daily?.trim() || '09:00–23:00'
  const deliveryDuration = config.deliveryDuration
  const defaultDistrict = config.defaultZone
  const feePerKm = getDeliveryFeePerKm(contact)
  const maxDistanceKm = getMaxDeliveryDistanceKm(contact)
  const rawFreeThreshold = contact?.freeDeliveryThreshold
  const freeThreshold =
    rawFreeThreshold !== undefined && rawFreeThreshold !== null && Number.isFinite(Number(rawFreeThreshold))
      ? Math.max(0, Math.round(Number(rawFreeThreshold)))
      : 0
  const freeMaxKm = getFreeDeliveryMaxKm(contact)
  const zones = config.zones

  const formattedPerKm = `${feePerKm.toLocaleString('en-US')} ֏`
  const formattedThreshold =
    freeThreshold > 0
      ? `${freeThreshold.toLocaleString('en-US')} ֏ և ավելի արժեքով պատվերների դեպքում`
      : ''
  const freeClause =
    freeThreshold > 0
      ? freeMaxKm
        ? `անվճար առաքում՝ ${formattedThreshold} (մինչև ${freeMaxKm} կմ)`
        : `անվճար առաքում՝ ${formattedThreshold}`
      : 'հաշվարկը միշտ կատարվում է ըստ կիլոմետրի'

  const trustFeatures: DeliveryFeatureItem[] = [
    {
      icon: Truck,
      title: 'Թափանցիկ հաշվարկ',
      desc: `${formattedPerKm}/կմ՝ ըստ քարտեզի երթուղու`,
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

  const serviceCards: DeliveryServiceCard[] = [
    {
      icon: Truck,
      title: 'Առաքում ըստ կիլոմետրի',
      desc:
        freeThreshold > 0
          ? `Առաքման արժեքը հաշվարկվում է ըստ քարտեզի ճանապարհային հեռավորության՝ ${formattedPerKm}/կմ (մինչև ${maxDistanceKm} կմ), ${freeClause}։`
          : `Առաքման արժեքը հաշվարկվում է ըստ քարտեզի ճանապարհային հեռավորության՝ ${formattedPerKm}/կմ դրույքով (մինչև ${maxDistanceKm} կմ)։`,
      linkLabel: 'Սկսել գնումները',
      to: '/shop',
    },
    {
      icon: Clock,
      title: 'Արագ առաքում',
      desc: `${defaultDistrict}-ում և հարակից համայնքներում միջին առաքման տևողությունը՝ ${deliveryDuration}։ Ավելի հեռավոր ուղղությունները հաշվարկվում են ըստ երթուղու։`,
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
  ]

  const whyChooseItems: DeliveryFeatureItem[] = [
    {
      icon: BadgePercent,
      title: 'Արդար սակագներ',
      desc:
        freeThreshold > 0
          ? `${formattedPerKm}/կմ ըստ երթուղու, ${freeClause}`
          : `${formattedPerKm}/կմ՝ վճարում եք միայն իրական ճանապարհի համար`,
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

  const faqJsonLd =
    faqs.length > 0
      ? serializeJsonLd({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        })
      : null

  return {
    phone,
    telHref,
    workingHours,
    deliveryDuration,
    defaultDistrict,
    feePerKm,
    maxDistanceKm,
    freeThreshold,
    freeMaxKm,
    zones,
    formattedPerKm,
    formattedThreshold,
    freeClause,
    trustFeatures,
    serviceCards,
    whyChooseItems,
    faqJsonLd,
  }
}
