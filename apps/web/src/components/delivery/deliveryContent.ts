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
  deliveryFee: number
  freeThreshold: number
  zones: string[]
  formattedFee: string
  formattedThreshold: string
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
  const deliveryFee = config.deliveryFee
  const freeThreshold = config.freeDeliveryThreshold
  const zones = config.zones

  const formattedFee =
    deliveryFee === 0 ? 'Անվճար' : `${deliveryFee.toLocaleString('en-US')} ֏`
  const formattedThreshold =
    freeThreshold === 0
      ? 'բոլոր պատվերների համար'
      : `${freeThreshold.toLocaleString('en-US')} ֏ և ավելի արժեքով պատվերների դեպքում`

  const trustFeatures: DeliveryFeatureItem[] = [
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

  const serviceCards: DeliveryServiceCard[] = [
    {
      icon: Truck,
      title: 'Ստանդարտ առաքում',
      desc:
        freeThreshold === 0
          ? `Ամենօրյա մթերքների անվճար առաքում ${defaultDistrict}-ում և բոլոր համայնքներում։`
          : `Ամենօրյա մթերքների առաքում միասնական ${formattedFee} սակագնով, անվճար առաքում՝ ${formattedThreshold}։`,
      linkLabel: 'Սկսել գնումները',
      to: '/shop',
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
  ]

  const whyChooseItems: DeliveryFeatureItem[] = [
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
    deliveryFee,
    freeThreshold,
    zones,
    formattedFee,
    formattedThreshold,
    trustFeatures,
    serviceCards,
    whyChooseItems,
    faqJsonLd,
  }
}
