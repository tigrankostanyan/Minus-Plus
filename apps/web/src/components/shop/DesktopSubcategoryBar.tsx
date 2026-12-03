import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import type { Category } from '~/types/shop'

interface DesktopSubcategoryBarProps {
  activeCategory: Category
  activeSubcategorySlug?: string
}

export const DesktopSubcategoryBar = memo(function DesktopSubcategoryBar({
  activeCategory,
  activeSubcategorySlug,
}: DesktopSubcategoryBarProps) {
  if (activeCategory.subcategories.length === 0) return null

  return (
    <div className="mb-5 hidden flex-wrap items-center gap-2 lg:flex">
      <Link
        to="/shop"
        search={(prev) => ({
          sort: prev.sort,
          maxPrice: prev.maxPrice,
          tags: prev.tags,
          category: activeCategory.slug,
        })}
        className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
          !activeSubcategorySlug ? 'btn-primary' : 'btn-milk'
        }`}
      >
        Բոլոր ենթաբաժինները
      </Link>
      {activeCategory.subcategories.map((sub) => (
        <Link
          key={sub.slug}
          to="/shop"
          search={(prev) => ({
            sort: prev.sort,
            maxPrice: prev.maxPrice,
            tags: prev.tags,
            category: activeCategory.slug,
            subcategory: sub.slug,
          })}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
            activeSubcategorySlug === sub.slug ? 'btn-primary' : 'btn-milk'
          }`}
        >
          {sub.name} ({sub.itemCount})
        </Link>
      ))}
    </div>
  )
})
