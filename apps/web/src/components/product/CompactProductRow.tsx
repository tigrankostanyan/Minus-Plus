import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import type { Product } from '~/types/shop'
import { isOrderablePrice } from '~/utils/cartHelpers'
import { formatDram } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { ProductImagePlaceholder } from './ProductImagePlaceholder'

interface CompactProductRowProps {
  product: Product
}

export const CompactProductRow = memo(function CompactProductRow({
  product,
}: CompactProductRowProps) {
  return (
    <Link
      to="/product/$productId"
      params={{ productId: product.id }}
      className="group flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-[#F3FBF7]"
    >
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#ECECEC] bg-[#F8FAF9]">
        {product.image?.trim() ? (
          <img
            src={optimizeImageUrl(product.image, IMAGE_WIDTHS.thumb)}
            alt={product.name}
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <ProductImagePlaceholder compact />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 text-xs font-bold leading-snug text-[#253D4E] transition-colors group-hover:text-[#0E9F5A]">
          {product.name}
        </h3>
        <div className="mt-1 flex items-center gap-2">
          {!isOrderablePrice(product.price) ? (
            <span className="whitespace-nowrap text-xs font-semibold text-[#9CA3AF]">
              Գինը նշված չէ
            </span>
          ) : (
            <>
              <span className="whitespace-nowrap text-sm font-extrabold text-[#0E9F5A]">
                {formatDram(product.price)}
              </span>
              {product.oldPrice && (
                <span className="whitespace-nowrap text-[11px] text-[#47525A] line-through">
                  {formatDram(product.oldPrice)}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </Link>
  )
})
