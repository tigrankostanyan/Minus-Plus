import { useEffect, useMemo, useState } from 'react'
import { createFileRoute, Link, notFound, useRouter } from '@tanstack/react-router'
import { AlertCircle, ChevronRight, RefreshCw } from 'lucide-react'
import { ProductCard } from '~/components/product/ProductCard'
import { ProductGallery } from '~/components/product/ProductGallery'
import { ProductPurchaseBox } from '~/components/product/ProductPurchaseBox'
import { ProductSpecsTabs } from '~/components/product/ProductSpecsTabs'
import { loadProductDetail } from '~/services/productService'
import { shopStore } from '~/store/shopStore'
import type { Product, ProductVariant } from '~/types/shop'
import { buildCanonicalUrl } from '~/utils/canonical'
import { hasOrderableProductPrice, resolveProductVariant } from '~/utils/cartHelpers'
import { filterCompatiblePackOptions, getDefaultPack } from '~/utils/format'
import { serializeJsonLd } from '~/utils/safeHtml'
import { stripHtmlTags } from '~/utils/html'

export interface ProductDetailSearch {
  variant?: string
}

export const Route = createFileRoute('/product/$productId')({
  staleTime: 0,
  validateSearch: (search: Record<string, unknown>): ProductDetailSearch => ({
    variant:
      typeof search.variant === 'string' && search.variant.trim()
        ? search.variant.trim().slice(0, 64)
        : undefined,
  }),
  loader: async ({ params, abortController }) => {
    const data = await loadProductDetail(params.productId, abortController.signal)
    if (data?.aborted) {
      return data
    }
    if (!data?.product && !data?.error) {
      throw notFound()
    }
    return data
  },
  head: ({ loaderData }) => {
    const product = loaderData?.product
    const title = product
      ? `${product.name} | Plus-Minus`
      : 'Ապրանքը չի գտնվել | Plus-Minus'
    const plainDescription = product ? stripHtmlTags(product.description) : ''
    const description = product
      ? `${plainDescription} Գինը՝ ${product.price} ֏ (${product.unit}) · Արտադրող՝ ${product.producer}։`.trim()
      : 'Հնարավոր է ապրանքը տեղափոխվել է կամ հեռացվել տեսականուց։'
    const ogImage = product?.image ? buildCanonicalUrl(product.image) : undefined

    return {
      meta: [
        { title },
        { name: 'description', content: description },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description },
        ...(ogImage
          ? [
              { property: 'og:image', content: ogImage },
              { name: 'twitter:image', content: ogImage },
            ]
          : []),
      ],
      links: [
        ...(product ? [{ rel: 'canonical', href: buildCanonicalUrl(`/product/${product.id}`) }] : []),
        ...(product?.image
          ? [{ rel: 'preload', as: 'image', href: product.image, fetchPriority: 'high' as const }]
          : []),
      ],
    }
  },
  component: ProductDetailPage,
})

function ProductDetailPage() {
  const router = useRouter()
  const search = Route.useSearch()
  const { product, related, error } = Route.useLoaderData()
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    () => (product ? resolveProductVariant(product, search.variant)?.id : undefined),
  )

  useEffect(() => {
    setSelectedVariantId(product ? resolveProductVariant(product, search.variant)?.id : undefined)
  }, [product, search.variant])

  const selectedVariant = useMemo(
    () => (product ? resolveProductVariant(product, selectedVariantId) : undefined),
    [product, selectedVariantId],
  )
  const galleryImages = useMemo(() => {
    if (!product) return []
    if (selectedVariant) {
      if (Array.isArray(selectedVariant.images) && selectedVariant.images.length > 0) {
        return selectedVariant.images
      }
      if (selectedVariant.image) {
        return [selectedVariant.image]
      }
    }
    return product.gallery.length ? product.gallery : [product.image]
  }, [product, selectedVariant])

  useEffect(() => {
    const toSeed = product ? [product, ...related] : related
    if (toSeed.length > 0) {
      shopStore.seedProductCache(toSeed)
    }
  }, [product, related])

  if (error) {
    return (
      <div className="container-pm py-16 text-center">
        <AlertCircle className="mx-auto h-14 w-14 text-rose-500" />
        <h1 className="mt-4 text-2xl font-extrabold text-[#253D4E]">
          Չհաջողվեց բեռնել ապրանքի տվյալները
        </h1>
        <p className="mt-2 text-sm text-[#47525A]">
          Ստուգեք ինտերնետ կապը և փորձեք թարմացնել էջը։
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => void router.invalidate()}
            className="btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Կրկին փորձել</span>
          </button>
          <Link to="/shop" className="btn-milk px-6 py-3 text-sm">
            Վերադառնալ խանութ
          </Link>
        </div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="container-pm py-16 text-center">
        <h1 className="text-2xl font-extrabold text-[#253D4E]">Ապրանքը չի գտնվել</h1>
        <p className="mt-2 text-sm text-[#47525A]">
          Հնարավոր է ապրանքը տեղափոխվել է կամ հեռացվել տեսականուց։
        </p>
        <Link to="/shop" className="btn-primary mt-6 px-6 py-3 text-sm">
          Վերադառնալ խանութ
        </Link>
      </div>
    )
  }

  const productJsonLd = serializeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: (product.gallery.length ? product.gallery : [product.image])
      .filter(Boolean)
      .map((url) => buildCanonicalUrl(url)),
    description: stripHtmlTags(product.description),
    sku: product.id,
    brand: {
      '@type': 'Brand',
      name: product.producer,
    },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'AMD',
      price: product.price,
      availability:
        product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  })

  const breadcrumbJsonLd = serializeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Գլխավոր', item: buildCanonicalUrl('/') },
      {
        '@type': 'ListItem',
        position: 2,
        name: product.categoryLabel,
        item: buildCanonicalUrl(`/shop?category=${encodeURIComponent(product.category)}`),
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.name,
        item: buildCanonicalUrl(`/product/${product.id}`),
      },
    ],
  })

  return (
    <div className="container-pm pt-3 pb-6 min-[380px]:pt-4 sm:py-6 md:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: productJsonLd }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd }}
      />
      <nav className="mb-5 hidden flex-wrap items-center gap-1.5 text-xs text-[#47525A] md:mb-6 md:flex">
        <Link to="/" className="transition-colors hover:text-[#0E9F5A]">
          Գլխավոր
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link
          to="/shop"
          search={{ category: product.category }}
          className="transition-colors hover:text-[#0E9F5A]"
        >
          {product.categoryLabel}
        </Link>
        {product.subcategoryLabel && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              to="/shop"
              search={{ category: product.category, subcategory: product.subcategory }}
              className="transition-colors hover:text-[#0E9F5A]"
            >
              {product.subcategoryLabel}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-[#253D4E]">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-start md:gap-8 lg:gap-12">
        <div className="md:col-span-5 lg:col-span-5">
          <ProductGallery
            key={`gallery-${product.id}-${selectedVariant?.id ?? 'base'}`}
            name={selectedVariant ? `${product.name} — ${selectedVariant.label}` : product.name}
            images={galleryImages}
            price={product.price}
            oldPrice={product.oldPrice}
            unavailableLabel={
              (selectedVariant ? selectedVariant.stock : product.stock) <= 0
                ? 'Քանակն ավարտվել է'
                : !hasOrderableProductPrice(product)
                  ? 'Անհասանելի է'
                  : undefined
            }
          />
        </div>
        <div className="md:col-span-7 lg:col-span-7">
          <ProductInfoColumn
            key={`info-${product.id}`}
            product={product}
            selectedVariantId={selectedVariant?.id}
            onSelectVariant={(v) => setSelectedVariantId(v.id)}
          />
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-10 sm:mt-12">
          <h2 className="section-heading mb-6">Նմանատիպ ապրանքներ</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function ProductInfoColumn({
  product,
  selectedVariantId,
  onSelectVariant,
}: {
  product: Product
  selectedVariantId?: string
  onSelectVariant?: (variant: ProductVariant) => void
}) {
  const compatiblePacks = filterCompatiblePackOptions(product.unit, product.packOptions)
  const [selectedPack, setSelectedPack] = useState(() =>
    getDefaultPack({ unit: product.unit, packOptions: compatiblePacks }),
  )

  return (
    <>
      <ProductPurchaseBox
        product={product}
        selectedPack={selectedPack}
        onSelectPack={setSelectedPack}
        selectedVariantId={selectedVariantId}
        onSelectVariant={onSelectVariant}
      />
      <ProductSpecsTabs product={product} selectedPack={selectedPack} />
    </>
  )
}
