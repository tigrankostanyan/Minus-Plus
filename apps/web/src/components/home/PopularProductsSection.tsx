import { memo, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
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

  const visibleProducts = useMemo(() => {
    if (activeTab === 'new') {
      return [...products]
        .sort((a, b) => (b.dbId ?? 0) - (a.dbId ?? 0))
        .slice(0, 10)
    }
    const byRecentUpdate = (a: Product, b: Product) => {
      const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
      const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
      if (tb !== ta) return tb - ta
      return (b.dbId ?? 0) - (a.dbId ?? 0)
    }
    const filtered = products.filter((item) => {
      if (activeTab === 'all') return true
      if (activeTab === 'featured') return item.isFeatured
      if (activeTab === 'popular') return item.isPopular
      return item.category === activeTab
    })
    if (activeTab === 'featured' || activeTab === 'popular') {
      return [...filtered].sort(byRecentUpdate).slice(0, 10)
    }
    return filtered.slice(0, 10)
  }, [products, activeTab])

  return (
    <section className="cv-auto mt-8 sm:mt-10">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 sm:mb-4">
        <h2 className="section-heading">Պահանջված ապրանքներ</h2>
        <Link
          to="/shop"
          search={{ tab: 'popular' }}
          className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[#0E9F5A] transition-colors hover:underline sm:text-sm"
        >
          <span>Տեսնել բոլորը</span>
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="relative mb-5 sm:mb-6">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pr-6 sm:flex-wrap sm:overflow-visible sm:pb-0 sm:pr-0">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 whitespace-nowrap rounded-[8px] border px-4 py-1.5 text-xs font-medium transition-colors sm:text-[13px] ${
                activeTab === tab.id
                  ? 'pm-btn-gradient border-transparent text-white'
                  : 'border-[#EBEBEB] bg-white text-[#1A2433] hover:border-[#10B468] hover:text-[#10B468]'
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

      {visibleProducts.length === 0 ? (
        <div className="rounded border border-[#EBEBEB] bg-white px-4 py-10 text-center text-sm text-[#8D9299]">
          Այս բաժնում այս պահին առաջարկներ չկան։
        </div>
      ) : (
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {visibleProducts.map((product) => (
            <div
              key={product.id}
              className="flex w-[46%] min-w-[162px] max-w-[220px] shrink-0 snap-start sm:w-auto sm:min-w-0 sm:max-w-none"
            >
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
})
