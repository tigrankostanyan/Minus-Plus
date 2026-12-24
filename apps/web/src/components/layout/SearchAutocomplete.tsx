import { ArrowRight, Search, Sparkles } from 'lucide-react'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { ProductCartControl } from '~/components/product/ProductCartControl'
import type { CategorySlug, Product } from '~/types/shop'
import { isOrderablePrice } from '~/utils/cartHelpers'
import { formatDram } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { ProductImagePlaceholder } from '~/components/product/ProductImagePlaceholder'

interface SearchAutocompleteProps {
  open: boolean
  loading?: boolean
  searchError?: boolean
  validationError?: string | null
  query: string
  category: CategorySlug | 'all'
  matches: Product[]
  totalMatches?: number
  quickQueries: string[]
  activeIndex: number
  onHoverIndex: (index: number) => void
  onSelectProduct: (productId: string) => void
  onSelectQuickQuery: (q: string) => void
  onViewAll: () => void
}

export function SearchAutocomplete({
  open,
  loading = false,
  searchError = false,
  validationError = null,
  query,
  category,
  matches,
  totalMatches,
  quickQueries,
  activeIndex,
  onHoverIndex,
  onSelectProduct,
  onSelectQuickQuery,
  onViewAll,
}: SearchAutocompleteProps) {
  const trimmed = query.trim()
  const visibleMatches = matches.slice(0, 6)

  if (!open) return null

  return (
    <div
      role="listbox"
      aria-label="Որոնման արդյունքներ"
      data-lenis-prevent
      onMouseEnter={() => {
        if (activeIndex !== -1) onHoverIndex(-1)
      }}
      className="admin-popover-enter pm-thin-scroll absolute inset-x-0 top-full z-50 mt-2 max-h-[72vh] origin-top overflow-y-auto overscroll-contain rounded-2xl border border-[#DEF9EC] bg-white p-2 shadow-2xl sm:p-3"
    >
      {validationError && (
        <SearchValidationAlert variant="inline" message={validationError} className="mb-2" />
      )}
      {!trimmed ? (
        <div className="p-1.5">
          <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#47525A]">
            <Sparkles className="h-3.5 w-3.5 text-[#0E9F5A]" />
            <span>Բաժիններ արագ որոնման համար</span>
          </div>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {quickQueries.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onSelectQuickQuery(chip)}
                className="rounded-xl border border-[#ECECEC] bg-[#F8FAF9] px-3 py-1.5 text-xs font-semibold text-[#253D4E] transition-colors hover:border-[#BCE3C9] hover:bg-[#F3FBF7] hover:text-[#0E9F5A]"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      ) : trimmed.length < 2 ? (
        <div className="px-2 py-5 text-center text-xs font-medium text-[#47525A]">
          Մուտքագրեք առնվազն 2 նիշ՝ արագ որոնման համար
        </div>
      ) : loading && visibleMatches.length === 0 ? (
        <div className="px-2 py-6 text-center text-xs font-semibold text-[#47525A]">
          Որոնվում է…
        </div>
      ) : searchError && visibleMatches.length === 0 ? (
        <div className="px-2 py-5 text-center">
          <p className="text-xs font-bold text-rose-600 sm:text-sm">
            Չհաջողվեց կապ հաստատել սերվերի հետ
          </p>
          <p className="mt-1 text-[11px] text-[#47525A]">
            Ստուգեք կապը կամ սեղմեք Enter՝ կրկին փորձելու համար։
          </p>
        </div>
      ) : visibleMatches.length === 0 ? (
        <div className="px-2 py-5 text-center">
          <Search className="mx-auto h-7 w-7 text-[#BCE3C9]" />
          <p className="mt-2 text-xs font-bold text-[#253D4E] sm:text-sm">
            «{trimmed}» հարցումով ապրանք չի գտնվել
            {category !== 'all' ? ' ընտրված բաժնում' : ''}
          </p>
          {quickQueries.length > 0 && (
            <>
              <p className="mt-1 text-[11px] text-[#47525A]">
                Փորձեք այլ բառ կամ ընտրեք բաժիններից՝
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {quickQueries.slice(0, 4).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => onSelectQuickQuery(chip)}
                    className="rounded-xl border border-[#ECECEC] bg-[#F8FAF9] px-2.5 py-1 text-xs font-semibold text-[#0E9F5A] hover:border-[#BCE3C9] hover:bg-[#F3FBF7]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className={`space-y-1 transition-opacity duration-150 ${loading ? 'opacity-65' : 'opacity-100'}`}>
          {loading && (
            <div className="px-2 pb-0.5 text-[11px] font-semibold text-[#0E9F5A]">
              Թարմացվում է…
            </div>
          )}
          {visibleMatches.map((product, index) => {
            const highlighted = index === activeIndex

            const unpriced = !isOrderablePrice(product.price)
            const priceContent = (
              <>
                <span
                  className={`whitespace-nowrap text-xs ${
                    unpriced ? 'font-semibold text-[#9CA3AF]' : 'font-extrabold text-[#0E9F5A]'
                  }`}
                >
                  {unpriced ? 'Գինը նշված չէ' : formatDram(product.price)}
                </span>
                {!unpriced && product.oldPrice && (
                  <span className="whitespace-nowrap text-[10px] text-[#47525A] line-through">
                    {formatDram(product.oldPrice)}
                  </span>
                )}
              </>
            )

            return (
              <div
                key={product.id}
                role="option"
                aria-selected={highlighted}
                onClick={() => onSelectProduct(product.id)}
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl px-2 py-2 transition-colors min-[400px]:items-center sm:gap-3 sm:px-3 ${
                  highlighted ? 'bg-[#F3FBF7] ring-1 ring-[#DEF9EC]' : 'hover:bg-[#F8FAF9]'
                }`}
              >
                {product.image?.trim() ? (
                  <img
                    src={optimizeImageUrl(product.image, IMAGE_WIDTHS.thumb)}
                    alt={product.name}
                    width={44}
                    height={44}
                    decoding="async"
                    className="h-11 w-11 shrink-0 rounded-xl border border-[#ECECEC] bg-[#F8FAF9] object-cover"
                  />
                ) : (
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#ECECEC] bg-[#F8FAF9]">
                    <ProductImagePlaceholder compact />
                  </div>
                )}

                <div className="flex min-w-0 flex-1 flex-col gap-1.5 min-[400px]:flex-row min-[400px]:items-center min-[400px]:justify-between min-[400px]:gap-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs font-bold leading-snug text-[#253D4E] sm:text-sm">
                      {product.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#47525A]">
                      {product.producer} · {product.unit}
                    </p>
                    <div className="mt-0.5 hidden items-center gap-1.5 min-[400px]:flex">
                      {priceContent}
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 min-[400px]:shrink-0 min-[400px]:justify-end"
                    onClick={(e) => {
                      e.stopPropagation()
                    }}
                  >
                    <div className="flex items-center gap-1.5 min-[400px]:hidden">
                      {priceContent}
                    </div>

                    <ProductCartControl product={product} variant="autocomplete" />
                  </div>
                </div>
              </div>
            )
          })}

          <div className="border-t border-[#F0F4F2] pt-2">
            <button
              type="button"
              onClick={onViewAll}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#F3FBF7] py-2 text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#DEF9EC]"
            >
              <span>Դիտել բոլոր արդյունքները ({totalMatches ?? matches.length})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
