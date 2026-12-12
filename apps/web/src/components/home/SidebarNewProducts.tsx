import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { CompactProductRow } from '~/components/product/CompactProductRow'
import type { Product } from '~/types/shop'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

interface SidebarNewProductsProps {
  products: Product[]
  promoImage?: string
}

export const SidebarNewProducts = memo(function SidebarNewProducts({
  products,
  promoImage,
}: SidebarNewProductsProps) {
  const bannerImg = promoImage || products[0]?.image || ''
  return (
    <div className="space-y-6">
      <div className="sidebar-widget">
        <h2 className="widget-title">Նոր ապրանքներ</h2>
        <div className="divide-y divide-gray-100">
          {products.slice(0, 3).map((item) => (
            <div key={item.id} className="py-1.5 first:pt-0 last:pb-0">
              <CompactProductRow product={item} />
            </div>
          ))}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-2xl bg-[#F4F0E6] p-6 border border-[#ECECEC]">
        <span className="text-xs font-semibold text-[#47525A]">Բնական մթերք</span>
        <h2 className="mt-1.5 text-lg font-extrabold leading-snug text-[#253D4E]">
          Խնայեք <span className="text-[#0E9F5A]">17%</span> բնական հյութերի վրա
        </h2>
        <Link
          to="/shop"
          search={{ category: 'drinks' }}
          className="btn-primary mt-4 px-3.5 py-2 text-xs"
        >
          <span>Դիտել</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        {bannerImg && (
          <img
            src={optimizeImageUrl(bannerImg, IMAGE_WIDTHS.card)}
            alt="Բնական հյութ"
            width={280}
            height={144}
            loading="lazy"
            decoding="async"
            className="mt-4 h-36 w-full rounded-xl object-cover"
          />
        )}
      </div>
    </div>
  )
})
