import { memo } from 'react'
import { Loader2, Plus, ShoppingCart } from 'lucide-react'
import { QuantityStepper } from '~/components/common/QuantityStepper'
import {
  useCartPackQuantity,
  useMaxAddablePackQuantity,
  useVariantStock,
  useShopActions,
  useShopHydrated,
} from '~/hooks/useShopStore'
import type { Product } from '~/types/shop'
import {
  getDefaultPack,
  getVariantProduct,
  hasOrderableProductPrice,
  resolveProductVariant,
} from '~/utils/cartHelpers'

type CartControlVariant = 'card' | 'card-pill' | 'deal' | 'autocomplete'

interface ProductCartControlProps {
  product: Product
  variant?: CartControlVariant
  /** Chosen variant of a grouped product; price, unit and stock follow it. */
  variantId?: string
}

const OUT_OF_STOCK_CLASSES: Record<'card' | 'deal', string> = {
  card: 'h-8.5 shrink-0 whitespace-nowrap cursor-not-allowed rounded-xl border border-gray-200 bg-gray-100 px-2.5 text-[11px] font-semibold text-gray-500 opacity-65 sm:h-9 sm:px-3 sm:text-xs',
  deal: 'h-8 shrink-0 whitespace-nowrap cursor-not-allowed rounded-xl border border-gray-200 bg-gray-100 px-2.5 text-xs font-semibold text-gray-500 opacity-65',
}

const ADD_BUTTON_CLASSES: Record<Exclude<CartControlVariant, 'card-pill'>, string> = {
  card: 'btn-mint h-8.5 shrink-0 whitespace-nowrap px-2.5 text-[11px] sm:h-9 sm:px-3 sm:text-xs',
  deal: 'btn-mint h-8 shrink-0 whitespace-nowrap px-2.5 text-[11px] sm:text-xs',
  autocomplete: 'btn-mint h-8 shrink-0 whitespace-nowrap px-2.5 text-xs',
}

export const ProductCartControl = memo(function ProductCartControl({
  product,
  variant = 'card',
  variantId,
}: ProductCartControlProps) {
  const chosenVariant = variantId ? resolveProductVariant(product, variantId) : undefined
  const sellable = getVariantProduct(product, chosenVariant)
  const defaultPack = getDefaultPack(sellable)
  const isHydrated = useShopHydrated()
  const quantity = useCartPackQuantity(product.id, defaultPack, chosenVariant?.id)
  const liveStock = useVariantStock(product, chosenVariant?.id)
  const maxAddable = useMaxAddablePackQuantity(product, defaultPack, chosenVariant?.id)
  const { addToCart, updateQuantity } = useShopActions()
  const atStockCap = maxAddable <= 0
  const isUnpriced = !hasOrderableProductPrice(sellable, defaultPack)

  if (liveStock <= 0 || isUnpriced) {
    const label = liveStock <= 0 ? 'Քանակն ավարտվել է' : 'Անհասանելի է'
    if (variant === 'card-pill') {
      return (
        <span className="inline-flex h-7 items-center whitespace-nowrap rounded-full bg-rose-50 px-2.5 text-[10px] font-bold text-rose-500 opacity-80">
          {liveStock <= 0 ? 'Ավարտվել է' : label}
        </span>
      )
    }

    if (variant === 'autocomplete') {
      return (
        <span className="inline-flex h-8 items-center whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-[10px] font-bold text-rose-500 opacity-80">
          {label}
        </span>
      )
    }

    return (
      <button type="button" disabled className={OUT_OF_STOCK_CLASSES[variant]}>
        {label}
      </button>
    )
  }

  if (quantity === 0) {
    if (variant === 'card-pill') {
      return (
        <button
          type="button"
          disabled={!isHydrated || atStockCap}
          aria-busy={!isHydrated || undefined}
          data-hydrating={!isHydrated ? 'true' : undefined}
          aria-label={`Ավելացնել ${product.name} զամբյուղ`}
          onClick={() => addToCart(product, 1, defaultPack, chosenVariant?.id)}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] shadow-xs transition-colors sm:h-8 sm:w-8 ${
            !isHydrated
              ? 'cursor-wait bg-[#E5EAE8] text-[#5B6B64]'
              : 'bg-[#1E2F3B] text-white hover:bg-[#1FD37F] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40'
          }`}
        >
          {!isHydrated ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          )}
        </button>
      )
    }

    return (
      <button
        type="button"
        disabled={!isHydrated || atStockCap}
        aria-busy={!isHydrated || undefined}
        data-hydrating={!isHydrated ? 'true' : undefined}
        aria-label={variant === 'autocomplete' ? `Ավելացնել ${product.name} զամբյուղ` : undefined}
        onClick={() => addToCart(product, 1, defaultPack, chosenVariant?.id)}
        className={`${ADD_BUTTON_CLASSES[variant]} ${
          !isHydrated
            ? 'cursor-wait opacity-75'
            : 'disabled:cursor-not-allowed disabled:opacity-50'
        }`}
      >
        {!isHydrated ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        ) : (
          <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{!isHydrated ? 'Պատրաստվում է…' : 'Ավելացնել'}</span>
      </button>
    )
  }

  return (
    <QuantityStepper
      size={variant === 'card' ? 'sm' : 'xs'}
      variant={variant === 'card-pill' ? 'pill' : 'mint'}
      quantity={quantity}
      maxReached={atStockCap}
      onDecrement={() => updateQuantity(product.id, quantity - 1, defaultPack, chosenVariant?.id)}
      onIncrement={() => updateQuantity(product.id, quantity + 1, defaultPack, chosenVariant?.id)}
    />
  )
})
