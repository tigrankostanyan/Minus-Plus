import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Heart, ShoppingBag, ShoppingCart } from 'lucide-react'
import { QuantityStepper } from '~/components/common/QuantityStepper'
import {
  useCartPackQuantity,
  useIsWishlisted,
  useMaxAddablePackQuantity,
  useProductCartQuantity,
  useShopActions,
  useVariantStock,
} from '~/hooks/useShopStore'
import type { Product, ProductVariant } from '~/types/shop'
import { hasOrderableProductPrice, resolveProductVariant } from '~/utils/cartHelpers'
import {
  calcDiscountPercent,
  filterCompatiblePackOptions,
  formatDescriptionForPack,
  formatDram,
  getDefaultPack,
  getPackPrice,
} from '~/utils/format'
import { sanitizeRichTextHtml } from '~/utils/html'
import { PackSelector } from './PackSelector'

interface ProductPurchaseBoxProps {
  product: Product
  selectedPack?: string
  onSelectPack?: (pack: string) => void
  selectedVariantId?: string
  onSelectVariant?: (variant: ProductVariant) => void
}

function InlineWishlistButton({ product }: { product: Product }) {
  const liked = useIsWishlisted(product.id)
  const { toggleWishlist } = useShopActions()

  return (
    <button
      type="button"
      onClick={() => toggleWishlist(product)}
      aria-label={liked ? 'Հեռացնել նախընտրածներից' : 'Ավելացնել նախընտրածներում'}
      aria-pressed={liked}
      className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
        liked ? 'text-rose-500' : 'text-[#0E9F5A] hover:text-[#0B874B]'
      }`}
    >
      <Heart className={`h-4 w-4 ${liked ? 'fill-rose-500' : ''}`} />
      <span>Նախընտրած</span>
    </button>
  )
}

function MobileWishlistButton({ product }: { product: Product }) {
  const liked = useIsWishlisted(product.id)
  const { toggleWishlist } = useShopActions()

  return (
    <button
      type="button"
      onClick={() => toggleWishlist(product)}
      aria-label={liked ? 'Հեռացնել նախընտրածներից' : 'Ավելացնել նախընտրածներում'}
      aria-pressed={liked}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] border transition-colors md:hidden ${
        liked
          ? 'border-rose-200 bg-rose-50 text-rose-500'
          : 'border-[#E6EAE8] bg-white text-[#47525A] hover:border-rose-200 hover:text-rose-500'
      }`}
    >
      <Heart className={`h-5 w-5 ${liked ? 'fill-rose-500' : ''}`} />
    </button>
  )
}

export function ProductPurchaseBox({
  product,
  selectedPack: controlledPack,
  onSelectPack,
  selectedVariantId: controlledVariantId,
  onSelectVariant,
}: ProductPurchaseBoxProps) {
  const compatiblePackOptions = filterCompatiblePackOptions(product.unit, product.packOptions)
  const [internalPack, setInternalPack] = useState(() =>
    getDefaultPack({ unit: product.unit, packOptions: compatiblePackOptions }),
  )
  const selectedPack = controlledPack ?? internalPack
  const handleSelectPack = onSelectPack ?? setInternalPack
  const variants = product.variants ?? []
  const [internalVariantId, setInternalVariantId] = useState<string | undefined>(
    () => resolveProductVariant(product)?.id,
  )
  const activeVariantId = controlledVariantId ?? internalVariantId
  const selectedVariant = resolveProductVariant(product, activeVariantId)
  const handleSelectVariant = (variant: ProductVariant) => {
    setInternalVariantId(variant.id)
    onSelectVariant?.(variant)
  }
  const [quantity, setQuantity] = useState(1)

  const liveStock = useVariantStock(product, selectedVariant?.id)
  const inCartTotalQty = useProductCartQuantity(product.id)
  const inCartPackQty = useCartPackQuantity(product.id, selectedPack, selectedVariant?.id)
  const maxAddable = useMaxAddablePackQuantity(
    { ...product, packOptions: compatiblePackOptions },
    selectedPack,
    selectedVariant?.id,
  )
  const { addToCart } = useShopActions()

  const effectiveQuantity = maxAddable <= 0 ? 1 : Math.min(quantity, maxAddable)

  const unitPrice = getPackPrice(
    product.price,
    product.unit,
    compatiblePackOptions,
    selectedPack,
  )
  const isUnpriced = !hasOrderableProductPrice(
    { ...product, packOptions: compatiblePackOptions },
    selectedPack,
  )
  const unitOldPrice = product.oldPrice
    ? getPackPrice(product.oldPrice, product.unit, compatiblePackOptions, selectedPack)
    : undefined
  const discount = calcDiscountPercent(unitPrice, unitOldPrice)
  const displayName = formatDescriptionForPack(product.name, product.unit, selectedPack)
  const formattedDescription = formatDescriptionForPack(
    product.description,
    product.unit,
    selectedPack,
  )

  return (
    <div>
      <h1 className="max-w-[26ch] text-balance text-xl font-extrabold leading-snug text-[#1E2F3B] sm:text-2xl md:text-[28px]">
        {displayName}
      </h1>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8A949E]">
          <span>Ապրանքի կոդը՝ {product.slug}</span>
          <span>ID՝ {product.dbId ?? product.id}</span>
        </div>
        <div className="hidden md:block">
          <InlineWishlistButton product={product} />
        </div>
      </div>

      {product.producer && (
        <div className="mt-3.5">
          <span className="inline-flex items-center rounded-full bg-[#ECF9F2] px-3 py-1 text-xs font-semibold text-[#0E9F5A]">
            {product.producer} ապրանքանիշ
          </span>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
        <span
          className={`whitespace-nowrap text-2xl font-extrabold sm:text-[28px] ${
            discount > 0 ? 'text-[#E53935]' : 'text-[#1E2F3B]'
          }`}
        >
          {formatDram(unitPrice)}
        </span>
        {unitOldPrice && (
          <span className="whitespace-nowrap text-base font-medium text-[#9CA3AF] line-through sm:text-lg">
            {formatDram(unitOldPrice)}
          </span>
        )}
        <span className="text-sm text-[#6B7280]">/{selectedPack || product.unit}</span>

        {inCartTotalQty > 0 && (
          <Link
            to="/cart"
            className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#ECF9F2] px-2.5 py-0.5 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#DEF9EC]"
          >
            <ShoppingBag className="h-3 w-3 shrink-0" />
            <span>Զամբյուղում՝ {inCartTotalQty} հատ</span>
          </Link>
        )}
      </div>

      {variants.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#47525A]">
            <span>Գույն / տարբերակ՝</span>
            {selectedVariant && (
              <span className="font-bold text-[#1E2F3B]">{selectedVariant.label}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {variants.map((variant) => {
              const isSelected = variant.id === selectedVariant?.id
              const isVarOut = variant.stock <= 0
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => handleSelectVariant(variant)}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-all ${
                    isSelected
                      ? 'border-[#0E9F5A] bg-[#ECF9F2] text-[#0E9F5A] ring-2 ring-[#0E9F5A]/20'
                      : 'border-[#E5E7EB] bg-white text-[#253D4E] hover:border-[#A8EDCC]'
                  } ${isVarOut ? 'opacity-55' : ''}`}
                >
                  <span
                    className="relative h-4 w-4 shrink-0 rounded-[4px] border border-black/15"
                    style={{ backgroundColor: variant.color }}
                  >
                    {isVarOut && (
                      <span className="pointer-events-none absolute inset-0 m-auto h-[1.5px] w-full -rotate-45 bg-rose-600" />
                    )}
                  </span>
                  <span className={isVarOut ? 'line-through' : ''}>{variant.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <PackSelector
        packOptions={compatiblePackOptions}
        basePrice={product.price}
        baseUnit={product.unit}
        selectedPack={selectedPack}
        onSelect={handleSelectPack}
      />

      <div className="mt-3.5 flex flex-wrap items-center gap-3 text-xs">
        {liveStock > 0 ? (
          <span className="font-semibold text-[#0E9F5A]">
            {maxAddable > 0
              ? `պահեստում՝ ${maxAddable} հատ`
              : 'Ամբողջ հասանելի քանակը զամբյուղում է'}
          </span>
        ) : (
          <span className="font-semibold text-rose-600">
            Այս պահին անհասանելի է · Քանակն ավարտվել է
          </span>
        )}
        {inCartPackQty > 0 && (
          <span className="text-[#8A949E]">· {inCartPackQty} հատ արդեն զամբյուղում</span>
        )}
      </div>

      <div className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-30 -mx-3 mt-4 flex items-center gap-1.5 border-t border-[#F0F2F1] bg-white/95 px-3 py-3 backdrop-blur-md min-[360px]:gap-2.5 min-[380px]:-mx-4 min-[380px]:px-4 min-[576px]:bottom-0 md:static md:mx-0 md:mt-5 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
        <MobileWishlistButton product={product} />

        <QuantityStepper
          size="lg"
          variant="pill"
          quantity={effectiveQuantity}
          disabled={isUnpriced || maxAddable <= 0}
          minReached={effectiveQuantity <= 1}
          maxReached={effectiveQuantity >= maxAddable}
          onDecrement={() => setQuantity(Math.max(1, effectiveQuantity - 1))}
          onIncrement={() => setQuantity(Math.min(maxAddable, effectiveQuantity + 1))}
        />

        <button
          type="button"
          disabled={isUnpriced || liveStock <= 0 || maxAddable <= 0}
          onClick={() => addToCart(product, effectiveQuantity, selectedPack, selectedVariant?.id)}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-bold leading-tight min-[360px]:gap-2 min-[360px]:px-5 min-[360px]:text-sm md:h-11 md:flex-none md:px-6 ${
            isUnpriced || liveStock <= 0 || maxAddable <= 0
              ? 'cursor-not-allowed border border-gray-200 bg-gray-100 text-gray-500 opacity-65'
              : 'pm-btn-gradient shadow-[0_8px_20px_-8px_rgba(31,211,127,0.55)] active:scale-[0.99]'
          }`}
        >
          <ShoppingCart className="h-4 w-4 shrink-0" />
          <span>
            {liveStock <= 0
              ? 'Քանակն ավարտվել է'
              : isUnpriced
                ? 'Գինը սահմանված չէ'
                : maxAddable <= 0
                  ? 'Առավելագույնը զամբյուղում է'
                  : 'Ավելացնել զամբյուղի մեջ'}
          </span>
        </button>
      </div>

      {formattedDescription && (
        <div
          className="mt-6 text-sm font-medium leading-relaxed text-[#253D4E] [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_p]:my-1"
          dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(formattedDescription) }}
        />
      )}
    </div>
  )
}
