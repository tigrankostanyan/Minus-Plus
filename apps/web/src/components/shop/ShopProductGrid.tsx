import { memo } from 'react'
import { PackageSearch } from 'lucide-react'
import { ProductCard } from '~/components/product/ProductCard'
import type { Product } from '~/types/shop'

interface ShopProductGridProps {
  products: Product[]
  onResetFilters: () => void
}

export const ShopProductGrid = memo(function ShopProductGrid({
  products,
  onResetFilters,
}: ShopProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="rounded-3xl border border-[#ECECEC] bg-white px-4 py-14 text-center sm:px-6 sm:py-16">
        <PackageSearch className="mx-auto h-12 w-12 text-[#0E9F5A]" />
        <h2 className="mt-4 text-lg font-bold text-[#253D4E]">Ապրանքներ չեն գտնվել</h2>
        <p className="mt-1 text-sm text-[#47525A]">
          Փորձեք փոխել որոնման բառը կամ մաքրել ընտրված ֆիլտրերը։
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="btn-primary mt-5 px-5 py-2.5 text-xs"
        >
          Ցուցադրել ամբողջ տեսականին
        </button>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
      {products.map((product, idx) => (
        <ProductCard
          key={product.id}
          product={product}
          priority={idx < 2}
          deferred={idx >= 8}
        />
      ))}
    </div>
  )
})
