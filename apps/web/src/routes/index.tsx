import { useEffect, useMemo } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { CategoryIcon } from '~/components/common/CategoryIcon'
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
    const rawHeroImage = loaderData?.heroSlides?.[0]?.image
    const heroImage = rawHeroImage
      ? rawHeroImage.replace('/images/hero_slides/large/', '/images/hero_slides/small/')
      : undefined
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

      {/* SAS-style asymmetric hero banner + 2 stacked right-side promo banners */}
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
                    ? '/hero-banners/promo-1.png'
                    : idx === 1
                      ? '/hero-banners/promo-2.png'
                      : optimizeImageUrl(banner.image, IMAGE_WIDTHS.banner)
                return (
                  <Link
                    key={banner.id}
                    to="/shop"
                    search={{ category: banner.category }}
                    className="group relative block flex-1 overflow-hidden"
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

        {/* Mobile category strip */}
        {categories.length > 0 && (
          <section aria-label="Բաժիններ" className="mt-5 lg:hidden">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-medium tracking-tight text-[#1A2433]">
                Բաժիններ
              </h2>
              <Link
                to="/shop"
                className="text-xs font-semibold text-[#0E9F5A] transition-colors hover:underline"
              >
                Տեսնել բոլորը
              </Link>
            </div>
            <div className="relative mt-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 pr-6">
                {categories.map((cat) => (
                  <Link
                    key={cat.slug}
                    to="/shop"
                    search={{ category: cat.slug }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#EBEBEB] bg-white px-3.5 py-2 text-xs font-medium text-[#1A2433] transition-colors hover:border-[#10B468] hover:text-[#0E9F5A] active:scale-95"
                  >
                    <CategoryIcon
                      iconName={cat.iconName}
                      color={cat.accentColor}
                      className="h-3.5 w-3.5 shrink-0"
                    />
                    <span className="whitespace-nowrap">{cat.shortName}</span>
                  </Link>
                ))}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-white to-transparent"
              />
            </div>
          </section>
        )}
      </div>

      {/* SAS-style full-bleed #F3F3F3 Categories band */}
      <div className="hidden bg-[#F3F3F3] py-8 lg:block lg:py-10">
        <div className="container-pm">
          <ShopByCategoriesSection categories={categories} products={products} />
        </div>
      </div>

      {/* Main content sections */}
      <div className="container-pm pb-6 pt-2 sm:pb-10">
        <PopularProductsSection products={products} />
        <DealsOfTheDaySection deals={deals} products={products} />
        <PromoBannersRow banners={promoBanners} />
        <FourColumnListsSection products={products} />
      </div>
    </>
  )
}
