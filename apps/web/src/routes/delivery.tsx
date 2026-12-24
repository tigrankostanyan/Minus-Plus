import { useMemo } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import { DeliveryBodySections } from '~/components/delivery/DeliveryBodySections'
import { buildDeliveryPageData } from '~/components/delivery/deliveryContent'
import { DeliveryHeroSection } from '~/components/delivery/DeliveryHeroSection'
import { DeliveryFaqSection } from '~/components/info/DeliveryFaqSection'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { fetchFaqs } from '~/services/productService'
import { buildCanonicalUrl } from '~/utils/canonical'

const PAGE_TITLE = 'Առաքում և վճարում | Plus-Minus'
const PAGE_DESCRIPTION =
  'Plus-Minus առաքում ըստ կիլոմետրի՝ քարտեզի ճանապարհային հեռավորությամբ մինչև 300 կմ։ Կանխիկ և անկանխիկ (POS) վճարում տեղում։'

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

  const data = useMemo(() => buildDeliveryPageData(contact, faqs), [contact, faqs])

  return (
    <div className="bg-white">
      {data.faqJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: data.faqJsonLd }} />
      )}

      <DeliveryHeroSection
        defaultDistrict={data.defaultDistrict}
        formattedPerKm={data.formattedPerKm}
        maxDistanceKm={data.maxDistanceKm}
        phone={data.phone}
        telHref={data.telHref}
        trustFeatures={data.trustFeatures}
      />

      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-18">
        <DeliveryBodySections
          freeThreshold={data.freeThreshold}
          freeMaxKm={data.freeMaxKm}
          formattedThreshold={data.formattedThreshold}
          formattedPerKm={data.formattedPerKm}
          maxDistanceKm={data.maxDistanceKm}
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
