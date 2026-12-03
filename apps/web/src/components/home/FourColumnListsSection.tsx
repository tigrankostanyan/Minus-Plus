import { memo, useMemo } from 'react'
import { CompactProductRow } from '~/components/product/CompactProductRow'
import type { Product } from '~/types/shop'

interface FourColumnListsSectionProps {
  products: Product[]
}

export const FourColumnListsSection = memo(function FourColumnListsSection({
  products,
}: FourColumnListsSectionProps) {
  const columns = useMemo(
    () => [
      {
        title: 'Ամենավաճառվող',
        items: products.filter((p) => p.isTopSelling).slice(0, 3),
      },
      {
        title: 'Թրենդային ապրանքներ',
        items: products.filter((p) => p.isTrending).slice(0, 3),
      },
      {
        title: 'Վերջերս ավելացված',
        items: products.filter((p) => p.isNew).slice(0, 3),
      },
      {
        title: 'Ընտրված ապրանքներ',
        items: products.filter((p) => p.isFeatured).slice(0, 3),
      },
    ],
    [products],
  )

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
