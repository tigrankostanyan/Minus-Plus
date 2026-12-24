import { createFileRoute } from '@tanstack/react-router'
import { buildAboutPageData } from '~/components/about/aboutContent'
import { AboutHeroSection } from '~/components/about/AboutHeroSection'
import { AboutPhilosophyAndCta } from '~/components/about/AboutPhilosophyAndCta'
import { AboutStoryAndMetrics } from '~/components/about/AboutStoryAndMetrics'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { fetchAboutSettings } from '~/services/productService'
import { buildCanonicalUrl } from '~/utils/canonical'

const PAGE_TITLE = 'Մեր մասին | Plus-Minus Առցանց խանութ'
const PAGE_DESCRIPTION =
  '«Plus-Minus» Առցանց խանութ՝ ամենօրյա տնտեսական և անհրաժեշտ ապրանքներ, մատչելի գներ և արագ առաքում Ք․ Արթիկում ու հարակից համայնքներում։'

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

function AboutPage() {
  const about = Route.useLoaderData()
  const { contact, categories } = useStoreConfig()
  const data = buildAboutPageData(about, contact, categories)

  return (
    <div className="bg-white">
      <AboutHeroSection
        heroEyebrow={data.heroEyebrow}
        heroTitle={data.heroTitle}
        showcaseCards={data.showcaseCards}
      />

      <div className="mx-auto max-w-[1320px] px-4 pt-8 pb-12 sm:px-6 sm:pt-12 sm:pb-16 lg:px-8">
        <AboutStoryAndMetrics storyParagraphs={data.storyParagraphs} metrics={data.metrics} />

        <AboutPhilosophyAndCta
          philosophyEyebrow={data.philosophyEyebrow}
          philosophyTitle={data.philosophyTitle}
          philosophyDescription={data.philosophyDescription}
          dealCardEyebrow={data.dealCardEyebrow}
          dealCardTitle={data.dealCardTitle}
          principles={data.principles}
          ctaBadge={data.ctaBadge}
          ctaTitle={data.ctaTitle}
          ctaDescription={data.ctaDescription}
          phone={data.phone}
          telHref={data.telHref}
        />
      </div>
    </div>
  )
}
