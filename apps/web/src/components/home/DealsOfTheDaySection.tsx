import { memo, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { ProductCard } from '~/components/product/ProductCard'
import type { DealItem, Product } from '~/types/shop'

interface DealsOfTheDaySectionProps {
  deals: DealItem[]
  products: Product[]
}

export const DealsOfTheDaySection = memo(function DealsOfTheDaySection({
  deals,
  products,
}: DealsOfTheDaySectionProps) {
  const dealProducts = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]))
    const manualDeals = deals
      .map((deal): Product | null => {
        const match = productMap.get(deal.productId)
        const displayPrice = deal.price > 0 ? deal.price : (match?.price ?? 0)
        const displayOldPrice = deal.oldPrice > 0 ? deal.oldPrice : match?.oldPrice
        if (match) {
          return {
            ...match,
            price: displayPrice,
            oldPrice: displayOldPrice,
          }
        }
        return {
          id: deal.productId,
          slug: deal.productId,
          name: deal.name,
          category: 'all',
          categoryLabel: '',
          subcategory: '',
          subcategoryLabel: '',
          price: displayPrice,
          oldPrice: displayOldPrice,
          unit: deal.unit || '1 հատ',
          producer: deal.producer,
          stock: deal.stock ?? 10,
          image: deal.image,
          gallery: deal.image ? [deal.image] : [],
          files: deal.files,
          description: '',
          specs: {
            weight: deal.unit || '',
            origin: '',
            shelfLife: '',
            storage: '',
          },
          packOptions:
            deal.packOptions && deal.packOptions.length > 0
              ? deal.packOptions
              : [deal.unit || '1 հատ'],
          tags: [],
        }
      })
      .filter((p): p is Product => p !== null)

    // Automatically append highest-discount active products if fewer than 5 manual deals exist
    const seenIds = new Set(manualDeals.map((p) => p.id))
    const discountPct = (p: Product) =>
      p.oldPrice && p.oldPrice > p.price ? ((p.oldPrice - p.price) / p.oldPrice) * 100 : 0

    const autoDiscounted = products
      .filter((p) => !seenIds.has(p.id) && Boolean(p.oldPrice && p.oldPrice > p.price))
      .sort((a, b) => discountPct(b) - discountPct(a))

    return [...manualDeals, ...autoDiscounted].slice(0, 5)
  }, [deals, products])

  if (dealProducts.length === 0) return null

  return (
    <section className="cv-auto mt-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 sm:mb-6">
        <h2 className="section-heading">Օրվա առաջարկներ</h2>
        <Link
          to="/shop"
          search={{ tab: 'deals' }}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#47525A] transition-colors hover:text-[#0E9F5A]"
        >
          <span>Բոլոր առաջարկները</span>
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {dealProducts.map((product) => (
          <div
            key={product.id}
            className="flex w-[46%] min-w-[162px] max-w-[220px] shrink-0 snap-start sm:w-auto sm:min-w-0 sm:max-w-none"
          >
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  )
})
