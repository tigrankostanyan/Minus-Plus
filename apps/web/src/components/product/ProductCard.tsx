import { memo, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { Heart, Minus, Plus } from 'lucide-react'
import {
  useCartPackQuantity,
  useIsWishlisted,
  useProductCartQuantity,
  useProductStock,
  useShopActions,
} from '~/hooks/useShopStore'
import type { Product, ProductBadgeType } from '~/types/shop'
import { getDefaultPack } from '~/utils/cartHelpers'
import { formatDram } from '~/utils/format'
import { ProductCardSlider } from './ProductCardSlider'

const BADGE_STYLES: Record<ProductBadgeType, string> = {
  hot: 'bg-[#1A2433] text-white',
  best: 'bg-[#1A2433] text-white',
  new: 'bg-[#1FD37F] text-white',
  sale: 'bg-[#0E9F5A] text-white',
}

interface ProductCardProps {
  product: Product
  priority?: boolean
  deferred?: boolean
}

function ProductWishlistButton({ product }: { product: Product }) {
  const liked = useIsWishlisted(product.id)
  const { toggleWishlist } = useShopActions()

  return (
    <button
      type="button"
      onClick={() => toggleWishlist(product)}
      aria-label={liked ? 'Հեռացնել նախընտրածներից' : 'Ավելացնել նախընտրածներում'}
      aria-pressed={liked}
      className={`absolute right-3.5 top-3.5 z-20 flex h-7 w-7 items-center justify-center rounded-full border shadow-2xs transition-colors sm:right-4.5 sm:top-4.5 sm:h-8 sm:w-8 ${
        liked
          ? 'border-rose-200 bg-rose-50/95 text-rose-600'
          : 'border-black/[0.05] bg-white/95 text-[#47525A] hover:text-rose-600'
      }`}
    >
      <Heart className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${liked ? 'fill-rose-500' : ''}`} />
    </button>
  )
}

function ProductCardFooter({
  product,
  liveStock,
}: {
  product: Product
  liveStock: number
}) {
  const defaultPack = getDefaultPack(product)
  const packQuantity = useCartPackQuantity(product.id, defaultPack)
  const totalQuantity = useProductCartQuantity(product.id)
  const { addToCart, updateQuantity } = useShopActions()
  const outOfStock = liveStock <= 0
  const inCart = packQuantity > 0 && !outOfStock
  const atStockCap = totalQuantity >= liveStock && !outOfStock
  const hasDiscount = Boolean(product.oldPrice && product.oldPrice > product.price)

  return (
    <div className="mt-auto pt-3">
      <div className="flex items-end justify-between gap-2">
        <div className="flex min-w-0 flex-col leading-tight">
          {hasDiscount && (
            <span className="mb-0.5 whitespace-nowrap text-[11px] text-[#8D9299] line-through">
              {formatDram(product.oldPrice!)}
            </span>
          )}
          <span
            className={`whitespace-nowrap text-[15px] font-bold sm:text-base ${
              hasDiscount ? 'text-[#0E9F5A]' : 'text-[#1A2433]'
            }`}
          >
            {formatDram(product.price)}
          </span>
          <span className="mt-0.5 truncate text-[11px] text-[#8D9299]">
            {product.unit}
          </span>
        </div>

        {outOfStock ? (
          <span className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-[5px] bg-rose-50 px-2.5 text-[10px] font-semibold text-rose-700">
            Սպառված է
          </span>
        ) : inCart ? (
          <div className="inline-flex h-8 shrink-0 items-center overflow-hidden rounded-[5px] border border-[#10B468] bg-white">
            <button
              type="button"
              onClick={() => updateQuantity(product.id, packQuantity - 1, defaultPack)}
              aria-label="Պակասեցնել քանակը"
              className="flex h-8 w-7 items-center justify-center bg-[#10B468] text-white transition-colors hover:bg-[#0E9F5A]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-6 text-center text-xs font-bold text-[#1A2433]">
              {packQuantity}
            </span>
            <button
              type="button"
              disabled={totalQuantity >= liveStock}
              onClick={() => updateQuantity(product.id, packQuantity + 1, defaultPack)}
              aria-label="Ավելացնել քանակը"
              className="flex h-8 w-7 items-center justify-center bg-[#10B468] text-white transition-colors hover:bg-[#0E9F5A] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={atStockCap}
            aria-label={
              atStockCap
                ? `${product.name} — պահեստի առավելագույն քանակը զամբյուղում է`
                : `Ավելացնել ${product.name} զամբյուղ`
            }
            onClick={() => addToCart(product, 1, defaultPack)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[#10B468] text-white shadow-[0_2px_4px_rgba(16,180,104,0.22)] transition-colors hover:bg-[#0E9F5A] active:scale-95 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400 disabled:shadow-none disabled:active:scale-100"
          >
            <Plus className="h-4 w-4 stroke-[2.2]" />
          </button>
        )}
      </div>
    </div>
  )
}

export const ProductCard = memo(function ProductCard({
  product,
  priority = false,
  deferred = false,
}: ProductCardProps) {
  const liveStock = useProductStock(product.id, product.stock)
  const outOfStock = liveStock <= 0
  const sliderImages = useMemo(
    () => (product.gallery.length > 0 ? product.gallery : [product.image]),
    [product.gallery, product.image],
  )
  const badgeClass = product.badge ? BADGE_STYLES[product.badge.type] : null

  return (
    <article
      className={`relative flex h-full w-full flex-col overflow-hidden rounded-[3px] border border-[#EBEBEB] bg-white p-2.5 transition-colors duration-200 [contain:layout_style] hover:border-[#A8EDCC] sm:p-3 ${
        deferred ? '[content-visibility:auto] [contain-intrinsic-size:auto_360px] ' : ''
      }${outOfStock ? 'opacity-80' : ''}`}
    >
      {product.badge && badgeClass && (
        <span
          className={`absolute left-2.5 top-2.5 z-20 inline-flex items-center rounded-[5px] px-2 py-0.5 text-[10px] font-semibold leading-tight tracking-wide sm:left-3 sm:top-3 ${badgeClass}`}
        >
          {product.badge.label}
        </span>
      )}

      <ProductWishlistButton product={product} />

      <div className="flex flex-1 flex-col">
        <ProductCardSlider
          productId={product.id}
          name={product.name}
          images={sliderImages}
          priority={priority}
        />

        <p className="h-4 truncate text-[10px] font-medium leading-4 text-[#47525A] sm:hidden">
          {product.producer}
        </p>

        <div className="hidden h-6 min-w-0 items-center gap-1.5 text-[11px] font-medium text-[#47525A] sm:flex">
          <Link
            to="/shop"
            search={{ category: product.category }}
            className="inline-flex min-h-6 min-w-0 items-center truncate py-0.5 transition-colors hover:text-[#0E9F5A]"
          >
            {product.categoryLabel}
          </Link>
          {product.subcategoryLabel && (
            <>
              <span className="shrink-0 text-gray-400" aria-hidden="true">
                ›
              </span>
              <Link
                to="/shop"
                search={{ category: product.category, subcategory: product.subcategory }}
                className="inline-flex min-h-6 min-w-0 items-center truncate py-0.5 text-[#0E9F5A] transition-colors hover:underline"
              >
                {product.subcategoryLabel}
              </Link>
            </>
          )}
        </div>

        <Link
          to="/product/$productId"
          params={{ productId: product.id }}
          className="mt-0.5 line-clamp-2 h-[2.25rem] overflow-hidden text-[13px] font-normal leading-[1.125rem] text-[#1A2433] transition-colors hover:text-[#0E9F5A] sm:mt-1 sm:h-10 sm:text-[13.5px] sm:leading-5"
        >
          {product.name}
        </Link>

        <p className="mt-1 hidden h-4 truncate text-[11px] leading-4 text-[#8D9299] sm:block">
          {product.producer}
        </p>
      </div>

      <ProductCardFooter product={product} liveStock={liveStock} />
    </article>
  )
})
