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
import { serializeJsonLd } from '~/utils/safeHtml'

export const Route = createFileRoute('/')({
  staleTime: 30_000,
  loader: () => loadHomeData(),
  head: ({ loaderData }) => {
    const heroImage = loaderData?.heroSlides?.[0]?.image || undefined
    return {
      links: [
        { rel: 'canonical', href: buildCanonicalUrl('/') },
        ...(heroImage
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

  const sidePromos = promoBanners.slice(0, 2)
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
            <HeroBanner slides={heroSlides} />
          </div>

          {hasSidePromos && (
            <div className="hidden min-w-0 flex-col gap-4 lg:col-span-4 lg:flex lg:h-[390px]">
              {sidePromos.map((banner, idx) => {
                const designedSrc =
                  idx === 0
                    ? '/hero-banners/promo-1.jpg'
                    : idx === 1
                      ? '/hero-banners/promo-2.jpg'
                      : optimizeImageUrl(banner.image, IMAGE_WIDTHS.banner)
                const targetCategory =
                  idx === 0 ? 'meat' : idx === 1 ? 'sweets' : banner.category
                return (
                  <Link
                    key={banner.id}
                    to="/shop"
                    search={{ category: targetCategory }}
                    className="group relative block flex-1 overflow-hidden rounded-[10px]"
                  >
                    <img
                      src={designedSrc}
                      alt={banner.title}
                      width={720}
                      height={280}
                      loading="eager"
                      decoding="async"
                      className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                    <span className="sr-only">{banner.title}</span>
                  </Link>
                )
              })}
            </div>
          )}
        </div>

      </div>

      <div className="bg-[#F3F3F3] py-6 sm:py-8 lg:py-10">
        <div className="container-pm">
          <ShopByCategoriesSection categories={categories} products={products} />
        </div>
      </div>

      <div className="container-pm pb-6 pt-2 sm:pb-10">
        <PopularProductsSection products={products} />
        <DealsOfTheDaySection deals={deals} products={products} />
        <PromoBannersRow banners={promoBanners} />
        <FourColumnListsSection products={products} />
      </div>
    </>
  )
}
