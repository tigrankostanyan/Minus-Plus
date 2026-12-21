import { memo, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { ProductCartControl } from '~/components/product/ProductCartControl'
import type { DealItem, Product } from '~/types/shop'
import { formatDram } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

interface DealsOfTheDaySectionProps {
  deals: DealItem[]
  products: Product[]
}

export const DealsOfTheDaySection = memo(function DealsOfTheDaySection({
  deals,
  products,
}: DealsOfTheDaySectionProps) {
  const resolvedDeals = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]))
    return deals.map((deal) => {
      const match = productMap.get(deal.productId)
      const displayPrice = deal.price > 0 ? deal.price : (match?.price ?? 0)
      const displayOldPrice = deal.oldPrice > 0 ? deal.oldPrice : match?.oldPrice
      const dealProduct: Product | undefined = match
        ? { ...match, price: displayPrice, oldPrice: displayOldPrice }
        : deal.stock !== undefined
          ? {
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
              stock: deal.stock,
              image: deal.image,
              gallery: deal.image ? [deal.image] : [],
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
          : undefined
      return { deal, displayPrice, displayOldPrice, dealProduct }
    })
  }, [deals, products])

  if (deals.length === 0) return null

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

      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:pb-0 xl:grid-cols-4">
        {resolvedDeals.map(({ deal, displayPrice, displayOldPrice, dealProduct }) => {

          return (
            <div
              key={deal.id}
              className="group flex w-[78%] min-w-[248px] max-w-[300px] shrink-0 snap-start flex-col sm:w-auto sm:min-w-0 sm:max-w-none"
            >
              <div className="relative overflow-hidden rounded-t-[10px] border border-[#EBEBEB]">
                <img
                  src={optimizeImageUrl(deal.image, IMAGE_WIDTHS.card)}
                  alt={deal.name}
                  width={400}
                  height={208}
                  loading="lazy"
                  decoding="async"
                  className="h-48 w-full object-cover transition-transform duration-300 group-hover:scale-105 sm:h-52"
                />
              </div>

              <div className="relative z-10 flex flex-1 flex-col justify-between rounded-b-[10px] border border-t-0 border-[#EBEBEB] bg-white p-3 transition-colors group-hover:border-[#A8EDCC] sm:p-3.5">
                <div>
                  <Link
                    to="/product/$productId"
                    params={{ productId: deal.productId }}
                    className="line-clamp-2 text-[13px] font-medium leading-snug text-[#1A2433] transition-colors hover:text-[#0E9F5A]"
                  >
                    {deal.name}
                  </Link>
                  <p className="mt-1 text-xs text-[#8D9299]">
                    Արտադրող՝ <span className="font-medium text-[#0E9F5A]">{deal.producer}</span>
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex flex-col leading-tight">
                    <span className="whitespace-nowrap text-base font-bold text-[#0E9F5A]">
                      {formatDram(displayPrice)}
                    </span>
                    {displayOldPrice && (
                      <span className="whitespace-nowrap text-xs text-[#8D9299] line-through">
                        {formatDram(displayOldPrice)}
                      </span>
                    )}
                  </div>

                  {dealProduct ? (
                    <ProductCartControl product={dealProduct} variant="deal" />
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="h-8 shrink-0 whitespace-nowrap cursor-not-allowed rounded-xl border border-gray-200 bg-gray-100 px-2.5 text-xs font-semibold text-gray-400"
                    >
                      Սպառված է
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
})
