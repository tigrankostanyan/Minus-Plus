import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { SwipeToDeleteRow } from '~/components/common/SwipeToDeleteRow'
import { ProductCartControl } from '~/components/product/ProductCartControl'
import { useProductStock, useShopActions } from '~/hooks/useShopStore'
import type { Product } from '~/types/shop'
import { isOrderablePrice } from '~/utils/cartHelpers'
import { formatDram } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

interface WishlistItemRowProps {
  product: Product
  swipeOpen?: boolean
  onSwipeOpenChange?: (open: boolean) => void
}

export const WishlistItemRow = memo(function WishlistItemRow({
  product,
  swipeOpen,
  onSwipeOpenChange,
}: WishlistItemRowProps) {
  const liveStock = useProductStock(product.id, product.stock)
  const { toggleWishlist } = useShopActions()
  const outOfStock = liveStock <= 0

  return (
    <SwipeToDeleteRow
      onDelete={() => toggleWishlist(product)}
      deleteLabel="Հեռացնել նախընտրածներից"
      isOpen={swipeOpen}
      onOpenChange={onSwipeOpenChange}
    >
      <div
        className={`relative flex items-center gap-2.5 rounded-[10px] border border-[#F0F2F1] bg-white p-2.5 min-[360px]:gap-3 min-[360px]:p-3 ${
          outOfStock ? 'opacity-80' : ''
        }`}
      >
        <Link
          to="/product/$productId"
          params={{ productId: product.id }}
          className="h-16 w-16 shrink-0 overflow-hidden rounded-[8px] border border-[#F0F2F1] bg-[#F7F9F8] min-[360px]:h-[72px] min-[360px]:w-[72px]"
        >
          <img
            src={optimizeImageUrl(product.image, IMAGE_WIDTHS.thumb)}
            alt={product.name}
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover"
          />
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <Link
                to="/product/$productId"
                params={{ productId: product.id }}
                className="line-clamp-2 text-[13px] font-bold leading-snug text-[#1E2F3B] transition-colors hover:text-[#0E9F5A]"
              >
                {product.name}
              </Link>
              <p className="mt-0.5 truncate text-[11px] text-[#8A949E]">
                {product.unit} · {product.producer}
              </p>
            </div>

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              aria-label="Հեռացնել նախընտրածներից"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-500"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-baseline gap-1.5">
              {!isOrderablePrice(product.price) ? (
                <span className="whitespace-nowrap text-xs font-semibold text-[#9CA3AF]">
                  Գինը նշված չէ
                </span>
              ) : (
                <>
                  <span className="whitespace-nowrap text-sm font-extrabold text-[#1E2F3B]">
                    {formatDram(product.price)}
                  </span>
                  {product.oldPrice && (
                    <span className="whitespace-nowrap text-[11px] text-[#9CA3AF] line-through">
                      {formatDram(product.oldPrice)}
                    </span>
                  )}
                </>
              )}
            </div>

            <ProductCartControl product={product} variant="card-pill" />
          </div>
        </div>
      </div>
    </SwipeToDeleteRow>
  )
})
