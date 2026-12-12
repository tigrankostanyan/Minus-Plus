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
  hot: 'bg-[#1E2F3B] text-white',
  best: 'bg-[#1E2F3B] text-white',
  new: 'bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] text-white',
  sale: 'bg-gradient-to-r from-[#F59E0B] via-[#F9A825] to-[#EB8A00] text-white',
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

  return (
    <div className="mt-auto pt-2.5 sm:pt-3.5">
      <div className="mb-1 flex h-3.5 items-center justify-between gap-2 px-1 text-[10px] leading-none sm:h-4 sm:text-[11px]">
        {product.oldPrice ? (
          <>
            <span className="whitespace-nowrap text-[#47525A] line-through">
              {formatDram(product.oldPrice)}
            </span>
            <span className="truncate text-[#47525A]">{product.unit}</span>
          </>
        ) : (
          <span className="truncate text-[#47525A]">{product.unit}</span>
        )}
      </div>

      <div
        className={`flex h-9 items-center justify-between gap-1.5 rounded-full pl-3 pr-1 transition-colors sm:h-10 sm:pl-3.5 sm:pr-1 ${
          inCart
            ? 'border border-[#BCE3C9] bg-[#E9F9F0]'
            : 'border border-transparent bg-[#F4F6F5]'
        }`}
      >
        <span className="min-w-0 truncate whitespace-nowrap text-[12.5px] font-extrabold text-[#1E2F3B] sm:text-sm">
          {formatDram(product.price)}
        </span>

        {outOfStock ? (
          <span className="inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full bg-rose-50 px-2.5 text-[10px] font-bold text-rose-700 sm:h-8 sm:text-[11px]">
            Սպառված է
          </span>
        ) : inCart ? (
          <div className="inline-flex h-7 shrink-0 items-center rounded-full bg-white px-0.5 shadow-2xs sm:h-8">
            <button
              type="button"
              onClick={() => updateQuantity(product.id, packQuantity - 1, defaultPack)}
              aria-label="Պակասեցնել քանակը"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#0E9F5A] transition-colors hover:bg-[#DEF9EC] sm:h-7 sm:w-7"
            >
              <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </button>
            <span className="min-w-4 text-center text-xs font-extrabold text-[#1E2F3B] sm:min-w-5">
              {packQuantity}
            </span>
            <button
              type="button"
              disabled={totalQuantity >= liveStock}
              onClick={() => updateQuantity(product.id, packQuantity + 1, defaultPack)}
              aria-label="Ավելացնել քանակը"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#0E9F5A] transition-colors hover:bg-[#DEF9EC] disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent sm:h-7 sm:w-7"
            >
              <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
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
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E2F3B] text-white shadow-xs transition-colors hover:bg-[#1FD37F] active:scale-95 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400 disabled:active:scale-100 sm:h-8 sm:w-8"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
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
      className={`relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#EFEFEF] bg-white p-2.5 shadow-[0_2px_12px_-6px_rgba(37,61,78,0.08)] transition-[border-color,box-shadow] duration-200 [contain:layout_style] hover:border-[#BCE3C9] hover:shadow-[0_12px_28px_-10px_rgba(37,61,78,0.12)] sm:rounded-[20px] sm:p-3.5 ${
        deferred ? '[content-visibility:auto] [contain-intrinsic-size:auto_360px] ' : ''
      }${outOfStock ? 'opacity-80' : ''}`}
    >
      {product.badge && badgeClass && (
        <span
          className={`absolute left-3.5 top-3.5 z-20 inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-extrabold leading-none tracking-wide shadow-sm sm:left-4.5 sm:top-4.5 sm:px-3 sm:py-1.5 sm:text-xs ${badgeClass}`}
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
          className="mt-0.5 line-clamp-2 h-[2.125rem] overflow-hidden text-[12.5px] font-bold leading-[1.0625rem] text-[#1E2F3B] transition-colors hover:text-[#0E9F5A] sm:mt-1 sm:h-10 sm:text-sm sm:leading-5"
        >
          {product.name}
        </Link>

        <p className="mt-1 hidden h-4 truncate text-xs leading-4 text-[#47525A] sm:block">
          Արտադրող՝ <span className="font-semibold text-[#0E9F5A]">{product.producer}</span>
        </p>
      </div>

      <ProductCardFooter product={product} liveStock={liveStock} />
    </article>
  )
})
