import { useMemo, useState, type FormEvent } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import { DeliveryBodySections } from '~/components/delivery/DeliveryBodySections'
import {
  buildDeliveryPageData,
  findMatchingDeliveryZone,
} from '~/components/delivery/deliveryContent'
import { DeliveryHeroSection } from '~/components/delivery/DeliveryHeroSection'
import { DeliveryFaqSection } from '~/components/info/DeliveryFaqSection'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { fetchFaqs } from '~/services/productService'
import { buildCanonicalUrl } from '~/utils/canonical'

const PAGE_TITLE = 'Առաքում և վճարում | Plus-Minus'
const PAGE_DESCRIPTION =
  'Թարմ մթերքների արագ առաքում Ք․ Արթիկում և հարակից համայնքներում՝ 35–50 րոպեում։ Անվճար առաքում՝ 10,000 ֏ և ավելի արժեքով պատվերների դեպքում, կանխիկ և անկանխիկ վճարում։'

export const Route = createFileRoute('/delivery')({
  loader: () => fetchFaqs(),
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
  const faqs = Route.useLoaderData()
  const { contact } = useStoreConfig()
  const [zoneQuery, setZoneQuery] = useState('')
  const [checkedQuery, setCheckedQuery] = useState<string | null>(null)

  const data = useMemo(() => buildDeliveryPageData(contact, faqs), [contact, faqs])
  const matchedZone = useMemo(
    () => findMatchingDeliveryZone(data.zones, checkedQuery),
    [data.zones, checkedQuery],
  )

  const handleZoneQueryChange = (value: string) => {
    setZoneQuery(value)
    if (checkedQuery !== null) setCheckedQuery(null)
  }

  const handleZoneCheck = (e: FormEvent) => {
    e.preventDefault()
    const clean = zoneQuery.trim()
    if (!clean) {
      document.getElementById('delivery-faq')?.scrollIntoView({ behavior: 'smooth' })
      return
    }
    setCheckedQuery(clean)
  }

  return (
    <div className="bg-white">
      {data.faqJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: data.faqJsonLd }} />
      )}

      <DeliveryHeroSection
        defaultDistrict={data.defaultDistrict}
        deliveryDuration={data.deliveryDuration}
        formattedFee={data.formattedFee}
        formattedThreshold={data.formattedThreshold}
        phone={data.phone}
        telHref={data.telHref}
        zoneQuery={zoneQuery}
        checkedQuery={checkedQuery}
        matchedZone={matchedZone}
        trustFeatures={data.trustFeatures}
        onZoneQueryChange={handleZoneQueryChange}
        onZoneCheck={handleZoneCheck}
      />

      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-18">
        <DeliveryBodySections
          freeThreshold={data.freeThreshold}
          formattedThreshold={data.formattedThreshold}
          serviceCards={data.serviceCards}
          whyChooseItems={data.whyChooseItems}
        />

        <div id="delivery-faq" className="mt-16 scroll-mt-36 sm:mt-20">
          <RevealOnScroll as="section">
            <DeliveryFaqSection
              items={faqs}
              phone={data.phone}
              workingHours={data.workingHours}
            />
          </RevealOnScroll>
        </div>
      </div>
    </div>
  )
}
