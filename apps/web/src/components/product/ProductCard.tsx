import { memo, useCallback, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useVariantStock } from '~/hooks/useShopStore'
import type { Product, ProductBadgeType } from '~/types/shop'
import {
  getDefaultPack,
  getVariantProduct,
  hasOrderableProductPrice,
  resolveProductVariant,
} from '~/utils/cartHelpers'
import { calcDiscountPercent, formatDram } from '~/utils/format'
import { ProductCardAction, ProductWishlistButton } from './ProductCardAction'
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
  const sellable = getVariantProduct(product, selectedVariant)
  const isUnpriced = !hasOrderableProductPrice(sellable, getDefaultPack(sellable))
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
    const all = product.gallery.length > 0 ? product.gallery : product.image ? [product.image] : []
    return all.filter((u): u is string => typeof u === 'string' && u.trim().length > 0).slice(0, 3)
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
  const hasDiscount = Boolean(!isUnpriced && sellable.oldPrice && sellable.oldPrice > sellable.price)
  const discountPercent = hasDiscount ? calcDiscountPercent(sellable.price, sellable.oldPrice) : 0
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
          {isUnpriced ? (
            <span className="text-xs font-semibold text-[#9CA3AF]">Գինը նշված չէ</span>
          ) : (
            <>
              <span
                className={`whitespace-nowrap text-[15px] font-extrabold sm:text-base ${
                  hasDiscount ? 'text-[#E53935]' : 'text-[#1A2433]'
                }`}
              >
                {formatDram(sellable.price)}
              </span>
              {hasDiscount && (
                <span className="whitespace-nowrap text-xs font-medium text-[#9CA3AF] line-through">
                  {formatDram(sellable.oldPrice!)}
                </span>
              )}
              <span className="truncate text-[11px] text-[#6B7280]">/ {sellable.unit}</span>
            </>
          )}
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
          {sellable.name}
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
