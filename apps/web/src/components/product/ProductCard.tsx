import { memo, useCallback, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Heart, Minus, Plus, ShoppingCart } from 'lucide-react'
import {
  useCartPackQuantity,
  useIsWishlisted,
  useMaxAddablePackQuantity,
  useShopActions,
  useVariantStock,
} from '~/hooks/useShopStore'
import type { Product, ProductBadgeType, ProductVariant } from '~/types/shop'
import {
  getDefaultPack,
  hasOrderableProductPrice,
  resolveProductVariant,
} from '~/utils/cartHelpers'
import { calcDiscountPercent, formatDram } from '~/utils/format'
import { ProductCardSlider } from './ProductCardSlider'

const BADGE_STYLES: Record<ProductBadgeType, string> = {
  hot: 'bg-[#1A2433] text-white',
  best: 'bg-[#1A2433] text-white',
  new: 'bg-gradient-to-br from-[#1FD37F] via-[#10B468] to-[#0B874B] text-white',
  sale: 'bg-[#E53935] text-white',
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
      className={`absolute right-2 top-2 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-transparent transition-transform hover:scale-110 active:scale-95 ${
        liked
          ? 'text-rose-500'
          : 'text-white hover:text-rose-500'
      }`}
    >
      <Heart
        className={`h-[22px] w-[22px] stroke-[2] drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)] ${
          liked ? 'fill-rose-500 text-rose-500' : 'fill-black/20 text-white'
        }`}
      />
    </button>
  )
}

function ProductCardAction({
  product,
  liveStock,
  selectedVariant,
}: {
  product: Product
  liveStock: number
  selectedVariant?: ProductVariant
}) {
  const defaultPack = getDefaultPack(product)
  const variantId = selectedVariant?.id
  const packQuantity = useCartPackQuantity(product.id, defaultPack, variantId)
  const maxAddable = useMaxAddablePackQuantity(product, defaultPack, variantId)
  const { addToCart, updateQuantity } = useShopActions()
  const outOfStock = liveStock <= 0
  const isUnpriced = !hasOrderableProductPrice(product, defaultPack)
  const inCart = packQuantity > 0 && !outOfStock && !isUnpriced
  const atStockCap = maxAddable <= 0 && !outOfStock && !isUnpriced

  if (outOfStock) {
    return (
      <button
        type="button"
        disabled
        className="mt-2.5 flex h-9 w-full cursor-not-allowed items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-[#F3F4F6] px-2 text-xs font-semibold text-[#6B7280] opacity-65"
      >
        Քանակն ավարտվել է
      </button>
    )
  }

  if (isUnpriced) {
    return (
      <div className="mt-2.5 flex h-9 w-full cursor-not-allowed items-center justify-center rounded-[8px] bg-[#F3F4F6] text-xs font-semibold text-[#9CA3AF]">
        Գինը նշված չէ
      </div>
    )
  }

  if (inCart) {
    return (
      <div className="mt-2.5 flex h-9 w-full items-center justify-between overflow-hidden rounded-[8px] bg-[#ECF9F2] px-1.5 text-[#0E9F5A]">
        <button
          type="button"
          onClick={() => updateQuantity(product.id, packQuantity - 1, defaultPack, variantId)}
          aria-label="Պակասեցնել քանակը"
          className="flex h-7 w-8 items-center justify-center rounded-[6px] transition-colors hover:bg-[#D8F3E5]"
        >
          <Minus className="h-3.5 w-3.5 stroke-[2.2]" />
        </button>
        <span className="text-xs font-extrabold tabular-nums text-[#1A2433]">
          {packQuantity}
        </span>
        <button
          type="button"
          disabled={atStockCap}
          onClick={() => updateQuantity(product.id, packQuantity + 1, defaultPack, variantId)}
          aria-label="Ավելացնել քանակը"
          className="flex h-7 w-8 items-center justify-center rounded-[6px] transition-colors hover:bg-[#D8F3E5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.2]" />
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      disabled={atStockCap}
      aria-label={
        atStockCap
          ? `${product.name} — պահեստի առավելագույն քանակը զամբյուղում է`
          : `Ավելացնել ${product.name} զամբյուղ`
      }
      onClick={() => addToCart(product, 1, defaultPack, variantId)}
      className="pm-btn-gradient mt-2.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-[8px] px-3 text-xs font-bold text-white active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-[#F3F4F6] disabled:text-[#9CA3AF] disabled:shadow-none disabled:active:scale-100"
    >
      <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
      <span>Զամբյուղ</span>
    </button>
  )
}

export const ProductCard = memo(function ProductCard({
  product,
  priority = false,
  deferred = false,
}: ProductCardProps) {
  const variants = product.variants ?? []
  const hasVariants = variants.length > 0
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    () => resolveProductVariant(product)?.id,
  )
  const selectedVariant = useMemo(
    () => (hasVariants ? resolveProductVariant(product, selectedVariantId) : undefined),
    [hasVariants, product, selectedVariantId],
  )
  const liveStock = useVariantStock(product, selectedVariant?.id)
  const outOfStock = liveStock <= 0
  const isUnpriced = !hasOrderableProductPrice(product, getDefaultPack(product))
  const isUnavailable = outOfStock || isUnpriced
  const unavailableLabel = outOfStock ? 'Քանակն ավարտվել է' : 'Անհասանելի է'
  const sliderImages = useMemo(() => {
    if (hasVariants) {
      const variantCovers = variants
        .map((v) => v.images?.[0] || v.image)
        .filter((u): u is string => Boolean(u))
      if (variantCovers.length > 0) {
        return variantCovers.slice(0, 3)
      }
    }
    const all = product.gallery.length > 0 ? product.gallery : [product.image]
    return all.slice(0, 3)
  }, [hasVariants, variants, product.gallery, product.image])
  const activeSlideIndex = useMemo(() => {
    if (!selectedVariant) return undefined
    const vIdx = variants.findIndex((v) => v.id === selectedVariant.id)
    if (vIdx >= 0 && vIdx < sliderImages.length) return vIdx
    return 0
  }, [selectedVariant, variants, sliderImages.length])

  const handleSliderIndexChange = useCallback(
    (slideIdx: number) => {
      if (!hasVariants) return
      const matched = variants[slideIdx]
      if (matched) {
        setSelectedVariantId(matched.id)
      }
    },
    [hasVariants, variants],
  )

  const linkSearch = selectedVariant ? { variant: selectedVariant.id } : undefined
  const hasDiscount = Boolean(product.oldPrice && product.oldPrice > product.price)
  const discountPercent = hasDiscount ? calcDiscountPercent(product.price, product.oldPrice) : 0
  const badgeClass = product.badge ? BADGE_STYLES[product.badge.type] : null

  return (
    <article
      className={`group flex h-full w-full flex-col [contain:layout_style] ${
        deferred ? '[content-visibility:auto] [contain-intrinsic-size:auto_420px] ' : ''
      }${isUnavailable ? 'opacity-80' : ''}`}
    >
      {/* Portrait Image Container with Wishlist & Bottom-left Badge */}
      <div className="relative">
        <ProductWishlistButton product={product} />

        <div className={isUnavailable ? 'opacity-45 grayscale-[60%] transition-opacity' : ''}>
          <ProductCardSlider
            productId={product.id}
            name={product.name}
            images={sliderImages}
            priority={priority}
            activeIndex={activeSlideIndex}
            onIndexChange={hasVariants ? handleSliderIndexChange : undefined}
            linkSearch={linkSearch}
          />
        </div>

        {isUnavailable && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-[10px] bg-white/25">
            <span className="rounded-full border border-rose-200 bg-white/95 px-3 py-1 text-[11px] font-bold text-rose-600 shadow-xs backdrop-blur-xs">
              {unavailableLabel}
            </span>
          </div>
        )}

        {discountPercent > 0 ? (
          <span className="pointer-events-none absolute left-2.5 top-2.5 z-20 inline-flex items-center rounded-[6px] bg-[#E53935] px-2.5 py-1 text-xs font-extrabold leading-none text-white shadow-xs">
            -{discountPercent}%
          </span>
        ) : product.badge && badgeClass ? (
          <span
            className={`pointer-events-none absolute left-2.5 top-2.5 z-20 inline-flex items-center rounded-[6px] px-2.5 py-1 text-xs font-bold leading-none shadow-xs ${badgeClass}`}
          >
            {product.badge.label}
          </span>
        ) : null}

        {!isUnavailable && (
          <Link
            to="/product/$productId"
            params={{ productId: product.id }}
            search={linkSearch}
            className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-30 hidden h-9 translate-y-1 items-center justify-center rounded-[8px] border border-white/60 bg-white/85 text-xs font-bold text-[#1A2433] opacity-0 shadow-sm backdrop-blur-md transition-all duration-200 hover:bg-white hover:text-[#0E9F5A] group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 sm:flex"
          >
            Դիտել ապրանքը
          </Link>
        )}
      </div>

      {/* Info Section */}
      <div className="flex flex-1 flex-col pt-2.5">
        <div className="flex flex-wrap items-baseline gap-1.5 leading-none">
          <span
            className={`whitespace-nowrap text-[15px] font-extrabold sm:text-base ${
              hasDiscount ? 'text-[#E53935]' : 'text-[#1A2433]'
            }`}
          >
            {formatDram(product.price)}
          </span>
          {hasDiscount && (
            <span className="whitespace-nowrap text-xs font-medium text-[#9CA3AF] line-through">
              {formatDram(product.oldPrice!)}
            </span>
          )}
          <span className="truncate text-[11px] text-[#6B7280]">
            / {product.unit}
          </span>
        </div>

        <div className="mt-1.5 flex min-w-0 items-center gap-1 text-[11px] text-[#6B7280]">
          <span className="truncate font-semibold text-[#1A2433]">{product.producer}</span>
          {product.subcategoryLabel && (
            <>
              <span className="shrink-0 text-[#9CA3AF]">/</span>
              <Link
                to="/shop"
                search={{ category: product.category, subcategory: product.subcategory }}
                className="truncate transition-colors hover:text-[#0E9F5A]"
              >
                {product.subcategoryLabel}
              </Link>
            </>
          )}
        </div>

        <Link
          to="/product/$productId"
          params={{ productId: product.id }}
          search={linkSearch}
          className="mt-1 line-clamp-2 min-h-[2.25rem] text-[13px] font-normal leading-[1.125rem] text-[#374151] transition-colors hover:text-[#0E9F5A]"
        >
          {product.name}
        </Link>

        <div className="mt-auto">
          <ProductCardAction
            product={product}
            liveStock={liveStock}
            selectedVariant={selectedVariant}
          />
        </div>
      </div>
    </article>
  )
})
