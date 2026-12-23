import { memo, useMemo } from 'react'
import { CompactProductRow } from '~/components/product/CompactProductRow'
import type { Product } from '~/types/shop'

interface FourColumnListsSectionProps {
  products: Product[]
}

export const FourColumnListsSection = memo(function FourColumnListsSection({
  products,
}: FourColumnListsSectionProps) {
  const columns = useMemo(() => {
    const byRecentUpdate = (a: Product, b: Product) => {
      const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
      const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
      if (tb !== ta) return tb - ta
      return (b.dbId ?? 0) - (a.dbId ?? 0)
    }
    const newest = [...products].sort(byRecentUpdate)
    const discountPct = (p: Product) =>
      p.oldPrice && p.oldPrice > p.price
        ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100)
        : 0

    // Hybrid: manually pinned `isTopSelling` first, then automatic by real order sales (`soldCount`),
    // then graceful fallback to popular/recent so the column is never empty when active products exist.
    const topSelling = [...products].sort((a, b) => {
      const pinnedDiff = Number(Boolean(b.isTopSelling)) - Number(Boolean(a.isTopSelling))
      if (pinnedDiff !== 0) return pinnedDiff
      const soldDiff = (b.soldCount ?? 0) - (a.soldCount ?? 0)
      if (soldDiff !== 0) return soldDiff
      const popDiff = Number(Boolean(b.isPopular)) - Number(Boolean(a.isPopular))
      if (popDiff !== 0) return popDiff
      return byRecentUpdate(a, b)
    })

    const trending = [...products].sort((a, b) => {
      const score = (p: Product) =>
        (p.isTrending ? 50 : 0) +
        (p.soldCount ?? 0) * 5 +
        (p.isPopular ? 20 : 0) +
        discountPct(p)
      const diff = score(b) - score(a)
      return diff !== 0 ? diff : byRecentUpdate(a, b)
    })

    // Hybrid: manually marked `isFeatured` first, then automatic fallback by discount / popular.
    const featured = [...products].sort((a, b) => {
      const featDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured))
      if (featDiff !== 0) return featDiff
      const discDiff = discountPct(b) - discountPct(a)
      if (discDiff !== 0) return discDiff
      const popDiff = Number(Boolean(b.isPopular)) - Number(Boolean(a.isPopular))
      if (popDiff !== 0) return popDiff
      return byRecentUpdate(a, b)
    })

    return [
      {
        title: 'Ամենավաճառվող',
        items: topSelling.slice(0, 3),
      },
      {
        title: 'Թրենդային ապրանքներ',
        items: trending.slice(0, 3),
      },
      {
        title: 'Վերջերս ավելացված',
        items: newest.slice(0, 3),
      },
      {
        title: 'Ընտրված ապրանքներ',
        items: featured.slice(0, 3),
      },
    ]
  }, [products])

  return (
    <section className="cv-auto mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {columns.map((col) => (
        <div key={col.title}>
          <h2 className="widget-title">{col.title}</h2>
          <div className="space-y-2">
            {col.items.map((product) => (
              <CompactProductRow key={product.id} product={product} />
            ))}
          </div>
        </div>
      ))}
    </section>
  )
})
