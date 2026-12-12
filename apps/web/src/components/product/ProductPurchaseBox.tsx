import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertCircle,
  Heart,
  PackageCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  Truck,
} from 'lucide-react'
import { QuantityStepper } from '~/components/common/QuantityStepper'
import {
  useCartPackQuantity,
  useIsWishlisted,
  useProductCartQuantity,
  useProductStock,
  useShopActions,
} from '~/hooks/useShopStore'
import type { Product } from '~/types/shop'
import { calcDiscountPercent, formatDram, getDefaultPack, getPackPrice } from '~/utils/format'
import { PackSelector } from './PackSelector'

interface ProductPurchaseBoxProps {
  product: Product
}

function PurchaseWishlistButton({ product }: { product: Product }) {
  const liked = useIsWishlisted(product.id)
  const { toggleWishlist } = useShopActions()

  return (
    <button
      type="button"
      onClick={() => toggleWishlist(product)}
      aria-label={liked ? 'Հեռացնել նախընտրածներից' : 'Ավելացնել նախընտրածներում'}
      aria-pressed={liked}
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition-colors ${
        liked
          ? 'border-rose-200 bg-rose-50 text-rose-500'
          : 'border-[#E6EAE8] bg-white text-[#47525A] hover:border-rose-200 hover:text-rose-500'
      }`}
    >
      <Heart className={`h-5 w-5 ${liked ? 'fill-rose-500' : ''}`} />
    </button>
  )
}

export function ProductPurchaseBox({ product }: ProductPurchaseBoxProps) {
  const [selectedPack, setSelectedPack] = useState(() => getDefaultPack(product))
  const [quantity, setQuantity] = useState(1)

  const liveStock = useProductStock(product.id, product.stock)
  const inCartTotalQty = useProductCartQuantity(product.id)
  const inCartPackQty = useCartPackQuantity(product.id, selectedPack)
  const { addToCart } = useShopActions()

  const maxAddable = Math.max(0, liveStock - inCartTotalQty)
  const effectiveQuantity = maxAddable <= 0 ? 1 : Math.min(quantity, maxAddable)

  const unitPrice = getPackPrice(product.price, product.unit, product.packOptions, selectedPack)
  const unitOldPrice = product.oldPrice
    ? getPackPrice(product.oldPrice, product.unit, product.packOptions, selectedPack)
    : undefined
  const discount = calcDiscountPercent(unitPrice, unitOldPrice)

  return (
    <div className="flex flex-col justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#8A949E]">
          {product.producer}
        </p>

        <h1 className="mt-1 text-xl font-extrabold leading-tight text-[#1E2F3B] sm:text-2xl md:text-3xl">
          {product.name}
        </h1>

        {inCartTotalQty > 0 && (
          <div className="mt-2 flex items-center text-xs">
            <Link
              to="/cart"
              className="inline-flex items-center gap-1 rounded-full bg-[#ECF9F2] px-2.5 py-0.5 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#DEF9EC]"
            >
              <ShoppingBag className="h-3 w-3 shrink-0" />
              <span>Զամբյուղում՝ {inCartTotalQty} հատ</span>
            </Link>
          </div>
        )}

        <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
          <span className="whitespace-nowrap text-2xl font-extrabold text-[#1E2F3B] sm:text-3xl">
            {formatDram(unitPrice)}
          </span>
          {unitOldPrice && (
            <span className="whitespace-nowrap text-base font-medium text-[#9CA3AF] line-through sm:text-lg">
              {formatDram(unitOldPrice)}
            </span>
          )}
          {discount > 0 && (
            <span className="rounded-lg bg-gradient-to-r from-[#F59E0B] via-[#F9A825] to-[#EB8A00] px-2.5 py-1 text-xs font-extrabold text-white shadow-xs">
              -{discount}%
            </span>
          )}
        </div>

        <PackSelector
          packOptions={product.packOptions}
          basePrice={product.price}
          baseUnit={product.unit}
          selectedPack={selectedPack}
          onSelect={setSelectedPack}
        />

        <div className="mt-5 space-y-2 text-xs">
          {liveStock > 0 ? (
            <div className="flex items-center gap-2 font-semibold text-[#0E9F5A]">
              <PackageCheck className="h-4 w-4 shrink-0 text-[#10B468]" />
              <span>
                {maxAddable > 0
                  ? `Հասանելի է պահեստում (${maxAddable} հատ)`
                  : 'Ամբողջ հասանելի քանակը զամբյուղում է'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 font-semibold text-rose-600">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Սպառված է</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-[#47525A]">
            <Truck className="h-4 w-4 shrink-0 text-[#8A949E]" />
            <span>Արագ առաքում 35-50 րոպեում</span>
          </div>
          <div className="flex items-center gap-2 text-[#47525A]">
            <Store className="h-4 w-4 shrink-0 text-[#8A949E]" />
            <span>Երաշխավորված թարմություն · Առկա է խանութում</span>
          </div>
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-[#4B5862] sm:text-sm">
          {product.description}
        </p>
      </div>

      <div className="mt-5 space-y-3 border-t border-[#F0F2F1] pt-4">
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F7F9F8] px-3.5 py-2.5 text-xs sm:px-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="font-semibold text-[#47525A]">
              Քանակ ({selectedPack})
              {inCartPackQty > 0 && (
                <span className="ml-1.5 font-bold text-[#0E9F5A]">· {inCartPackQty} զամբյուղում</span>
              )}
            </span>
            <strong className="whitespace-nowrap text-sm font-extrabold text-[#1E2F3B]">
              {formatDram(unitPrice * effectiveQuantity)}
            </strong>
          </div>

          <QuantityStepper
            size="md"
            variant="pill"
            quantity={effectiveQuantity}
            disabled={maxAddable <= 0}
            minReached={effectiveQuantity <= 1}
            maxReached={effectiveQuantity >= maxAddable}
            onDecrement={() => setQuantity(Math.max(1, effectiveQuantity - 1))}
            onIncrement={() => setQuantity(Math.min(maxAddable, effectiveQuantity + 1))}
          />
        </div>

        <div className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-30 -mx-3 mt-4 flex items-center gap-2.5 border-t border-[#F0F2F1] bg-white/95 px-3 py-3 backdrop-blur-md min-[380px]:-mx-4 min-[380px]:px-4 min-[576px]:bottom-0 md:static md:mx-0 md:mt-5 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
          <PurchaseWishlistButton product={product} />

          <button
            type="button"
            disabled={liveStock <= 0 || maxAddable <= 0}
            onClick={() => addToCart(product, effectiveQuantity, selectedPack)}
            className={`inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold transition-colors ${
              liveStock <= 0 || maxAddable <= 0
                ? 'cursor-not-allowed border border-gray-200 bg-gray-100 text-gray-400'
                : 'btn-primary shadow-[0_8px_20px_-8px_rgba(31,211,127,0.55)]'
            }`}
          >
            <ShoppingCart className="h-4 w-4 shrink-0" />
            <span>
              {liveStock <= 0
                ? 'Սպառված է'
                : maxAddable <= 0
                  ? 'Առավելագույնը զամբյուղում է'
                  : `Ավելացնել զամբյուղում (${effectiveQuantity})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
