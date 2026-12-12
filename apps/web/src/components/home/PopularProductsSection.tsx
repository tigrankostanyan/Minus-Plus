import { memo, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ProductCard } from '~/components/product/ProductCard'
import type { Product } from '~/types/shop'

const TABS = [
  { id: 'all', label: 'Բոլորը' },
  { id: 'featured', label: 'Ընտրված' },
  { id: 'popular', label: 'Պահանջված' },
  { id: 'new', label: 'Նոր ավելացված' },
  { id: 'dairy', label: 'Կաթնամթերք' },
  { id: 'fruits', label: 'Միրգ և բանջարեղեն' },
] as const

type TabId = (typeof TABS)[number]['id']

interface PopularProductsSectionProps {
  products: Product[]
}

export const PopularProductsSection = memo(function PopularProductsSection({
  products,
}: PopularProductsSectionProps) {
  const [activeTab, setActiveTab] = useState<TabId>('all')

  const visibleProducts = useMemo(
    () =>
      products
        .filter((item) => {
          if (activeTab === 'all') return true
          if (activeTab === 'featured') return item.isFeatured
          if (activeTab === 'popular') return item.isPopular
          if (activeTab === 'new') return item.isNew
          return item.category === activeTab
        })
        .slice(0, 10),
    [products, activeTab],
  )

  return (
    <section className="mt-7 sm:mt-8">
      <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-2">
          <h2 className="section-heading">Պահանջված ապրանքներ</h2>
          <Link
            to="/shop"
            search={{ tab: 'popular' }}
            className="text-xs font-semibold text-[#47525A] transition-colors hover:text-[#0E9F5A] sm:hidden"
          >
            Տեսնել բոլորը
          </Link>
        </div>

        <div className="relative w-full sm:w-auto">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pr-6 sm:flex-wrap sm:overflow-visible sm:pb-0 sm:pr-0">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-[color,background-color,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.25,0.8,0.25,1)] sm:text-sm ${
                  activeTab === tab.id
                    ? 'border-[#BCE3C9] bg-[#DEF9EC] text-[#0E9F5A]'
                    : 'border-[#ECECEC] bg-white text-[#253D4E] hover:border-[#BCE3C9] hover:bg-[#F3FBF7] hover:text-[#0E9F5A] sm:border-transparent sm:bg-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-white to-transparent sm:hidden"
          />
        </div>
      </div>

      {visibleProducts.length === 0 ? (
        <div className="rounded-2xl border border-[#ECECEC] bg-white px-4 py-10 text-center text-sm text-[#47525A]">
          Այս բաժնում այս պահին առաջարկներ չկան։
        </div>
      ) : (
        <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {visibleProducts.map((product) => (
            <div
              key={product.id}
              className="flex w-[46%] min-w-[162px] max-w-[210px] shrink-0 snap-start sm:w-auto sm:min-w-0 sm:max-w-none"
            >
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
})
