import { useEffect, useMemo } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { DealsOfTheDaySection } from '~/components/home/DealsOfTheDaySection'
import { FourColumnListsSection } from '~/components/home/FourColumnListsSection'
import { HeroBanner } from '~/components/home/HeroBanner'
import { PopularProductsSection } from '~/components/home/PopularProductsSection'
import { PromoBannersRow } from '~/components/home/PromoBannersRow'
import { ShopByCategoriesSection } from '~/components/home/ShopByCategoriesSection'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { loadHomeData } from '~/services/productService'
import { shopStore } from '~/store/shopStore'
import { buildCanonicalUrl } from '~/utils/canonical'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import {
  isPublishedHeroSlide,
  isPublishedPromoBanner,
  resolvePromoAccessibleLabel,
} from '~/utils/promoTargets'
import { serializeJsonLd } from '~/utils/safeHtml'

export const Route = createFileRoute('/')({
  staleTime: 0,
  loader: () => loadHomeData(),
  head: ({ loaderData }) => {
    const heroImage = loaderData?.heroSlides?.[0]?.image || undefined
    const mobileHeroImage = heroImage
      ? optimizeImageUrl(heroImage, IMAGE_WIDTHS.heroMobile)
      : undefined
    const hasSeparateMobileHero = Boolean(heroImage && mobileHeroImage && mobileHeroImage !== heroImage)
    return {
      links: [
        { rel: 'canonical', href: buildCanonicalUrl('/') },
        ...(hasSeparateMobileHero
          ? [
              {
                rel: 'preload',
                as: 'image',
                href: mobileHeroImage!,
                media: '(max-width: 767px)',
                fetchPriority: 'high' as const,
              },
              {
                rel: 'preload',
                as: 'image',
                href: heroImage!,
                media: '(min-width: 768px)',
                fetchPriority: 'high' as const,
              },
            ]
          : heroImage
            ? [
                {
                  rel: 'preload',
                  as: 'image',
                  href: heroImage,
                  fetchPriority: 'high' as const,
                },
              ]
            : []),
      ],
    }
  },
  component: HomePage,
})

function HomePage() {
  const { products, deals, promoBanners, heroSlides } = Route.useLoaderData()
  const { categories, contact } = useStoreConfig()

  useEffect(() => {
    shopStore.seedProductCache(products)
  }, [products])
  const storeJsonLd = useMemo(
    () =>
      contact
        ? serializeJsonLd({
            '@context': 'https://schema.org',
            '@type': 'GroceryStore',
            name: contact.companyName,
            telephone: contact.phone,
            email: contact.email,
            ...(contact.workingHours?.daily
              ? { openingHours: `Mo-Su ${contact.workingHours.daily}` }
              : {}),
            currenciesAccepted: 'AMD',
            paymentAccepted: 'Cash, Credit Card',
            address: {
              '@type': 'PostalAddress',
              streetAddress: contact.address,
              addressLocality: contact.defaultDeliveryDistrict,
              addressCountry: 'AM',
            },
          })
        : null,
    [contact],
  )

  const hasDeals =
    deals.length > 0 || products.some((p) => Boolean(p.price > 0 && p.oldPrice && p.oldPrice > p.price))
  const visibleHeroSlides = heroSlides.filter((s) =>
    isPublishedHeroSlide(s, categories, hasDeals),
  )
  const visiblePromos = promoBanners.filter((b) =>
    isPublishedPromoBanner(b, categories, hasDeals),
  )
  const sidePromos = visiblePromos
    .filter((b) => b.placement === 'hero_side' || b.id.startsWith('hero-side-'))
    .slice(0, 2)
  const rowPromos = visiblePromos.filter(
    (b) => b.placement !== 'hero_side' && !b.id.startsWith('hero-side-'),
  )
  const hasSidePromos = sidePromos.length > 0

  return (
    <>
      {storeJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: storeJsonLd }}
        />
      )}

      <div className="container-pm pb-6 pt-4 sm:pb-10 sm:pt-6">
        <div
          className={`grid grid-cols-1 gap-4 ${
            hasSidePromos ? 'lg:grid-cols-12 lg:gap-5' : ''
          }`}
        >
          <div className={hasSidePromos ? 'min-w-0 lg:col-span-8' : 'min-w-0'}>
            <HeroBanner slides={visibleHeroSlides} hasDeals={hasDeals} />
          </div>

          {hasSidePromos && (
            <div className="relative hidden min-w-0 lg:col-span-4 lg:block">
              <div className="absolute inset-0 flex flex-col gap-4">
                {sidePromos.map((banner) => {
                  const label = resolvePromoAccessibleLabel(banner, categories)
                  return (
                    <Link
                      key={banner.id}
                      to="/shop"
                      search={{ category: banner.category }}
                      className="group relative block min-h-0 flex-1 overflow-hidden rounded-[10px]"
                    >
                      <img
                        src={optimizeImageUrl(banner.image, IMAGE_WIDTHS.banner)}
                        alt={label}
                        width={720}
                        height={280}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                      <span className="sr-only">{label}</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          )}
        </div>

      </div>

      <div className="bg-[#F3F3F3] py-6 sm:py-8 lg:py-10">
        <div className="container-pm">
          <ShopByCategoriesSection
            categories={categories}
            products={products}
            hasDeals={hasDeals}
          />
        </div>
      </div>

      <div className="container-pm pb-6 pt-2 sm:pb-10">
        <PopularProductsSection products={products} />
        <DealsOfTheDaySection deals={deals} products={products} />
        <PromoBannersRow banners={rowPromos} categories={categories} />
        <FourColumnListsSection products={products} />
      </div>
    </>
  )
}
