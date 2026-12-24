import type { Product, ProductVariant } from '~/types/shop'
import { getVariantProduct } from '~/utils/cart/cartStock'
import { buildCanonicalUrl } from '~/utils/canonical'
import { stripHtmlTags } from '~/utils/html'
import { serializeJsonLd } from '~/utils/safeHtml'

export function buildProductStructuredData(
  baseProduct: Product,
  selectedVariant?: ProductVariant,
): { productJsonLd: string; breadcrumbJsonLd: string } {
  const product = getVariantProduct(baseProduct, selectedVariant)
  const variantImages = selectedVariant?.images?.filter(Boolean)
  const rawImages =
    variantImages && variantImages.length > 0
      ? variantImages
      : selectedVariant?.image
        ? [selectedVariant.image]
        : product.gallery.length > 0
          ? product.gallery
          : [product.image]

  const effectiveStock = selectedVariant ? selectedVariant.stock : product.stock

  const productJsonLd = serializeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: selectedVariant ? `${product.name} — ${selectedVariant.label}` : product.name,
    image: rawImages.filter(Boolean).map((url) => buildCanonicalUrl(url)),
    description: stripHtmlTags(product.description),
    sku: selectedVariant?.sku || baseProduct.id,
    brand: {
      '@type': 'Brand',
      name: product.producer,
    },
    ...(product.price > 0
      ? {
          offers: {
            '@type': 'Offer',
            priceCurrency: 'AMD',
            price: product.price,
            availability:
              effectiveStock > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
          },
        }
      : {}),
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

  return { productJsonLd, breadcrumbJsonLd }
}
