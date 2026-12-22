import {
  BadgePercent,
  Clock,
  CreditCard,
  Headphones,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { buildDeliveryFaqItems } from '~/components/info/DeliveryFaqSection'
import { DEFAULT_DELIVERY_ZONES } from '~/components/info/DeliveryZonesSection'
import type { StoreContact } from '~/types/shop'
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
  faqJsonLd: string
}

export function findMatchingDeliveryZone(zones: string[], query: string | null): string | null {
  const q = (query ?? '').trim().toLowerCase()
  if (!q) return null
  return (
    zones.find((z) => {
      const cleanZone = z.replace(/^Ք[.․]?\s*/i, '').toLowerCase()
      return cleanZone.includes(q) || z.toLowerCase().includes(q) || q.includes(cleanZone)
    }) ?? null
  )
}

export function buildDeliveryPageData(contact: StoreContact | null): DeliveryPageData {
  const phone = contact?.phone?.trim() || ''
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined
  const workingHours = contact?.workingHours?.daily?.trim() || '09:00–23:00'
  const deliveryDuration =
    contact?.deliveryDuration?.trim() ||
    contact?.workingHours?.deliveryDuration?.trim() ||
    '35-50 րոպե'
  const defaultDistrict = contact?.defaultDeliveryDistrict?.trim() || 'Ք. Արթիկ'
  const deliveryFee = typeof contact?.deliveryFee === 'number' ? contact.deliveryFee : 800
  const freeThreshold =
    typeof contact?.freeDeliveryThreshold === 'number' ? contact.freeDeliveryThreshold : 10000

  const fromConfig = contact?.deliveryDistricts?.filter((d) => d.trim().length > 0)
  const zones = fromConfig && fromConfig.length > 0 ? fromConfig : DEFAULT_DELIVERY_ZONES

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
    {
      icon: Store,
      title: 'Ստացում խանութից',
      desc: 'Պատվիրեք օնլայն և վերցրեք պատրաստի զամբյուղը մեր խանութից՝ Ձեզ հարմար ժամի։',
      linkLabel: 'Խանութի հասցեն',
      to: '/contact',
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
