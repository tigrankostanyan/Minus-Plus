import { useEffect, useMemo } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { CategoryIcon } from '~/components/common/CategoryIcon'
import { DealsOfTheDaySection } from '~/components/home/DealsOfTheDaySection'
import { FourColumnListsSection } from '~/components/home/FourColumnListsSection'
import { HeroBanner } from '~/components/home/HeroBanner'
import { PopularProductsSection } from '~/components/home/PopularProductsSection'
import { PromoBannersRow } from '~/components/home/PromoBannersRow'
import { ShopByCategoriesSection } from '~/components/home/ShopByCategoriesSection'
import { SidebarCategories } from '~/components/home/SidebarCategories'
import { SidebarNewProducts } from '~/components/home/SidebarNewProducts'
import { SidebarPriceFilter } from '~/components/home/SidebarPriceFilter'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { loadHomeData } from '~/services/productService'
import { shopStore } from '~/store/shopStore'
import { buildCanonicalUrl } from '~/utils/canonical'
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
  const sidebarNewProducts = useMemo(() => {
    const filtered = products.filter((p) => p.isNew)
    return filtered.length > 0 ? filtered : products
  }, [products])
  const drinksPromoImage = useMemo(
    () => products.find((p) => p.category === 'drinks')?.image,
    [products],
  )

  return (
    <div className="container-pm py-5 sm:py-6">
      {storeJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: storeJsonLd }}
        />
      )}
      <div className="flex flex-col gap-7 lg:flex-row">
        <div className="order-1 min-w-0 flex-1 lg:order-2">
          <HeroBanner slides={heroSlides} />

          {categories.length > 0 && (
            <section aria-label="Բաժիններ" className="mt-5 lg:hidden">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[16px] font-extrabold tracking-tight text-[#1E2F3B]">
                  Բաժիններ
                </h2>
                <Link
                  to="/shop"
                  className="text-xs font-semibold text-[#47525A] transition-colors hover:text-[#0E9F5A]"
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
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#EAECEB] bg-white px-3.5 py-2 text-xs font-semibold text-[#253D4E] shadow-[0_1px_4px_rgba(37,61,78,0.04)] transition-colors hover:border-[#BCE3C9] hover:text-[#0E9F5A] active:scale-95"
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

          <PopularProductsSection products={products} />
          <DealsOfTheDaySection deals={deals} products={products} />
          <PromoBannersRow banners={promoBanners} />
        </div>

        <aside className="order-2 w-full shrink-0 space-y-6 lg:order-1 lg:w-72">
          <div className="hidden lg:block">
            <SidebarCategories categories={categories} />
          </div>
          <SidebarPriceFilter />
          <SidebarNewProducts products={sidebarNewProducts} promoImage={drinksPromoImage} />
        </aside>
      </div>

      <div className="hidden lg:block">
        <ShopByCategoriesSection categories={categories} />
      </div>
      <FourColumnListsSection products={products} />
    </div>
  )
}
