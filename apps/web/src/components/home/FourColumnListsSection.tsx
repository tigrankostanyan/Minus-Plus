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
    const newest = [...products].sort((a, b) => (b.dbId ?? 0) - (a.dbId ?? 0))
    const trending = [...products].sort((a, b) => {
      const score = (p: Product) => {
        const discount =
          p.oldPrice && p.oldPrice > p.price
            ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100)
            : 0
        return (p.isTrending ? 50 : 0) + (p.isPopular ? 20 : 0) + discount
      }
      return score(b) - score(a)
    })

    return [
      {
        title: 'Ամենավաճառվող',
        items: products.filter((p) => p.isTopSelling).sort(byRecentUpdate).slice(0, 3),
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
        items: products.filter((p) => p.isFeatured).sort(byRecentUpdate).slice(0, 3),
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
