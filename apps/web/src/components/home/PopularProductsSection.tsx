import { memo, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { ProductCard } from '~/components/product/ProductCard'
import type { Product } from '~/types/shop'

interface PopularProductsSectionProps {
  products: Product[]
}

type TabId = 'popular' | 'new' | 'deals' | 'featured'

export const PopularProductsSection = memo(function PopularProductsSection({
  products,
}: PopularProductsSectionProps) {
  const [activeTab, setActiveTab] = useState<TabId>('popular')

  const hasFeatured = useMemo(() => products.some((p) => p.isFeatured), [products])
  const hasDiscounted = useMemo(
    () => products.some((p) => Boolean(p.oldPrice && p.oldPrice > p.price)),
    [products],
  )

  const tabs = useMemo(() => {
    const list: Array<{ id: TabId; label: string }> = [
      { id: 'popular', label: 'Պահանջված' },
      { id: 'new', label: 'Նոր ավելացված' },
    ]
    if (hasDiscounted) {
      list.push({ id: 'deals', label: 'Զեղչված' })
    }
    if (hasFeatured) {
      list.push({ id: 'featured', label: 'Ընտրված' })
    }
    return list
  }, [hasDiscounted, hasFeatured])

  const effectiveTab: TabId = tabs.some((t) => t.id === activeTab) ? activeTab : 'popular'

  const visibleProducts = useMemo(() => {
    const byRecentUpdate = (a: Product, b: Product) => {
      const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
      const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
      if (tb !== ta) return tb - ta
      return (b.dbId ?? 0) - (a.dbId ?? 0)
    }
    const discountPct = (p: Product) =>
      p.oldPrice && p.oldPrice > p.price
        ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100)
        : 0

    if (effectiveTab === 'new') {
      return [...products].sort(byRecentUpdate).slice(0, 10)
    }
    if (effectiveTab === 'deals') {
      return products
        .filter((p) => Boolean(p.oldPrice && p.oldPrice > p.price))
        .sort((a, b) => discountPct(b) - discountPct(a) || byRecentUpdate(a, b))
        .slice(0, 10)
    }
    if (effectiveTab === 'featured') {
      return products
        .filter((p) => p.isFeatured)
        .sort(byRecentUpdate)
        .slice(0, 10)
    }
    // `popular`: manually marked `isPopular` first, then automatic by real orders (`soldCount`), then recent.
    return [...products]
      .sort((a, b) => {
        const popDiff = Number(Boolean(b.isPopular)) - Number(Boolean(a.isPopular))
        if (popDiff !== 0) return popDiff
        const soldDiff = (b.soldCount ?? 0) - (a.soldCount ?? 0)
        if (soldDiff !== 0) return soldDiff
        return byRecentUpdate(a, b)
      })
      .slice(0, 10)
  }, [products, effectiveTab])

  if (products.length === 0) return null

  return (
    <section className="cv-auto mt-8 sm:mt-10">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 sm:mb-4">
        <h2 className="section-heading">Պահանջված ապրանքներ</h2>
        <Link
          to="/shop"
          search={{ tab: effectiveTab === 'new' ? 'new' : effectiveTab === 'deals' ? 'deals' : 'popular' }}
          className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[#0E9F5A] transition-colors hover:underline sm:text-sm"
        >
          <span>Տեսնել բոլորը</span>
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      {tabs.length > 1 && (
        <div className="relative mb-5 sm:mb-6">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pr-6 sm:flex-wrap sm:overflow-visible sm:pb-0 sm:pr-0">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-[8px] border px-4 py-1.5 text-xs font-medium transition-colors sm:text-[13px] ${
                  effectiveTab === tab.id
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
      )}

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
