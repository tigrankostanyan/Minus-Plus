import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertCircle, Heart, Trash2, X } from 'lucide-react'
import { QuantityStepper } from '~/components/common/QuantityStepper'
import { SwipeToDeleteRow } from '~/components/common/SwipeToDeleteRow'
import {
  useCartLineEffectiveQuantity,
  useIsWishlisted,
  useProductCartStockUnits,
  useShopActions,
  useVariantStock,
} from '~/hooks/useShopStore'
import type { CartItem } from '~/types/shop'
import {
  getCartItemUnitPrice,
  getLineStockUnits,
  hasOrderableProductPrice,
} from '~/utils/cartHelpers'
import { formatDram, getMaxPackQuantity } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { ProductImagePlaceholder } from '~/components/product/ProductImagePlaceholder'

interface CartItemRowProps {
  item: CartItem
  rowKey: string
  swipeOpen?: boolean
  onSwipeOpenChange?: (rowKey: string, open: boolean) => void
}

export const CartItemRow = memo(function CartItemRow({
  item,
  rowKey,
  swipeOpen,
  onSwipeOpenChange,
}: CartItemRowProps) {
  const { product, quantity, selectedPack, variantId, variant } = item
  const liveStock = useVariantStock(product, variantId)
  const totalUnitsInCart = useProductCartStockUnits(product, variantId)
  const liked = useIsWishlisted(product.id)
  const { updateQuantity, removeFromCart, toggleWishlist } = useShopActions()

  const effectiveQuantity = useCartLineEffectiveQuantity(
    product.id,
    selectedPack,
    liveStock <= 0
      ? 0
      : Math.min(
          quantity,
          getMaxPackQuantity(liveStock, product.unit, product.packOptions, selectedPack),
        ),
    variantId,
  )
  const displayImage = variant?.image || product.image
  const isPriceMissing = !hasOrderableProductPrice(product, selectedPack)
  const isDeactivated = liveStock <= 0 || effectiveQuantity <= 0 || isPriceMissing
  const atCap =
    totalUnitsInCart -
      getLineStockUnits(product, selectedPack, quantity) +
      getLineStockUnits(product, selectedPack, quantity + 1) >
    liveStock
  const unitPrice = getCartItemUnitPrice(item)
  const lineTotal = isDeactivated ? 0 : unitPrice * effectiveQuantity

  return (
    <SwipeToDeleteRow
      onDelete={() => removeFromCart(product.id, selectedPack, variantId)}
      deleteLabel="Հեռացնել ապրանքը զամբյուղից"
      isOpen={swipeOpen}
      onOpenChange={onSwipeOpenChange ? (open) => onSwipeOpenChange(rowKey, open) : undefined}
    >
      <div
        className={`relative flex items-center gap-2.5 rounded-[10px] border p-2.5 transition-colors min-[360px]:gap-3 min-[360px]:p-3 sm:gap-4 sm:p-4 ${
          isDeactivated
            ? 'border-rose-200 bg-gray-50/90 opacity-80'
            : 'border-[#F0F2F1] bg-white'
        }`}
      >
        <Link
          to="/product/$productId"
          params={{ productId: product.id }}
          search={variantId ? { variant: variantId } : undefined}
          className="h-16 w-16 shrink-0 overflow-hidden rounded-[8px] border border-[#F0F2F1] bg-[#F7F9F8] min-[360px]:h-[72px] min-[360px]:w-[72px] sm:h-20 sm:w-24"
        >
          {displayImage?.trim() ? (
            <img
              src={optimizeImageUrl(displayImage, IMAGE_WIDTHS.thumb)}
              alt={variant ? `${product.name} — ${variant.label}` : product.name}
              decoding="async"
              draggable={false}
              className={`h-full w-full object-cover ${isDeactivated ? 'grayscale' : ''}`}
            />
          ) : (
            <ProductImagePlaceholder compact />
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <Link
                to="/product/$productId"
                params={{ productId: product.id }}
                search={variantId ? { variant: variantId } : undefined}
                className={`line-clamp-2 text-[13px] font-bold leading-snug transition-colors hover:text-[#0E9F5A] sm:text-sm ${
                  isDeactivated ? 'text-gray-500 line-through' : 'text-[#1E2F3B]'
                }`}
              >
                {product.name}
              </Link>

              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#8A949E] sm:text-xs">
                {variant && (
                  <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#E5E7EB] bg-[#F8FAFC] px-2 py-0.5 text-[10.5px] font-semibold text-[#1E2F3B]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-[3px] border border-black/15"
                      style={{ backgroundColor: variant.color }}
                    />
                    <span>{variant.label}</span>
                  </span>
                )}
                <span className="truncate">
                  {selectedPack} · {product.producer}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => toggleWishlist(product, variantId)}
                aria-label={liked ? 'Հեռացնել նախընտրածներից' : 'Ավելացնել նախընտրածներում'}
                aria-pressed={liked}
                title={liked ? 'Հեռացնել նախընտրածներից' : 'Ավելացնել նախընտրածներում'}
                className={`flex h-7 w-7 items-center justify-center rounded-[8px] transition-all hover:scale-110 active:scale-95 ${
                  liked
                    ? 'text-rose-500'
                    : 'text-gray-400 hover:bg-rose-50/70 hover:text-rose-500'
                }`}
              >
                <Heart className={`h-[18px] w-[18px] ${liked ? 'fill-rose-500' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => removeFromCart(product.id, selectedPack, variantId)}
                aria-label="Հեռացնել ապրանքը"
                className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-500 sm:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {isDeactivated ? (
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-600 sm:text-[11px]">
                <AlertCircle className="h-3 w-3 shrink-0" />
                <span>
                  {isPriceMissing
                    ? 'Ապաակտիվացված է · Գինը սահմանված չէ'
                    : 'Ապաակտիվացված է · Սպառվել է'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => removeFromCart(product.id, selectedPack, variantId)}
                aria-label="Հեռացնել ապրանքը"
                className="hidden rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-500 sm:inline-flex"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="whitespace-nowrap text-sm font-extrabold text-[#1E2F3B] sm:text-base">
                  {formatDram(lineTotal)}
                </span>
                {effectiveQuantity > 1 && (
                  <span className="hidden whitespace-nowrap text-[11px] font-medium text-[#8A949E] sm:inline">
                    ({formatDram(unitPrice)} / հատ)
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <QuantityStepper
                  size="sm"
                  variant="pill"
                  quantity={effectiveQuantity}
                  disabled={isDeactivated}
                  minReached={effectiveQuantity <= 1}
                  maxReached={atCap}
                  onDecrement={() =>
                    updateQuantity(product.id, effectiveQuantity - 1, selectedPack, variantId)
                  }
                  onIncrement={() =>
                    updateQuantity(product.id, effectiveQuantity + 1, selectedPack, variantId)
                  }
                />

                <button
                  type="button"
                  onClick={() => removeFromCart(product.id, selectedPack, variantId)}
                  aria-label="Հեռացնել ապրանքը"
                  className="hidden rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-500 sm:inline-flex"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </SwipeToDeleteRow>
  )
})
