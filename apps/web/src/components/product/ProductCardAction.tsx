import { Heart, Minus, Plus, ShoppingCart } from 'lucide-react'
import {
  useCartPackQuantity,
  useIsWishlisted,
  useMaxAddablePackQuantity,
  useShopActions,
} from '~/hooks/useShopStore'
import type { Product, ProductVariant } from '~/types/shop'
import { getDefaultPack, getVariantProduct, hasOrderableProductPrice } from '~/utils/cartHelpers'

export function ProductWishlistButton({ product }: { product: Product }) {
  const liked = useIsWishlisted(product.id)
  const { toggleWishlist } = useShopActions()

  return (
    <button
      type="button"
      onClick={() => toggleWishlist(product)}
      aria-label={liked ? 'Հեռացնել նախընտրածներից' : 'Ավելացնել նախընտրածներում'}
      aria-pressed={liked}
      className={`absolute right-2 top-2 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-transparent transition-transform hover:scale-110 active:scale-95 ${
        liked ? 'text-rose-500' : 'text-white hover:text-rose-500'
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

export function ProductCardAction({
  product,
  liveStock,
  selectedVariant,
}: {
  product: Product
  liveStock: number
  selectedVariant?: ProductVariant
}) {
  const sellable = getVariantProduct(product, selectedVariant)
  const defaultPack = getDefaultPack(sellable)
  const variantId = selectedVariant?.id
  const packQuantity = useCartPackQuantity(product.id, defaultPack, variantId)
  const maxAddable = useMaxAddablePackQuantity(product, defaultPack, variantId)
  const { addToCart, updateQuantity } = useShopActions()
  const outOfStock = liveStock <= 0
  const isUnpriced = !hasOrderableProductPrice(sellable, defaultPack)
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
        Անհասանելի է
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
