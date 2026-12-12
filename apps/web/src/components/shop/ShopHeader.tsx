import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import type { Category, Subcategory } from '~/types/shop'

interface ShopHeaderProps {
  heading: string
  activeCategory?: Category
  activeSubcategory?: Subcategory
}

export const ShopHeader = memo(function ShopHeader({
  heading,
  activeCategory,
  activeSubcategory,
}: ShopHeaderProps) {
  return (
    <div className="mb-4 rounded-2xl border border-[#DEF9EC] bg-[#F3FBF7] px-3.5 py-3.5 sm:mb-7 sm:rounded-3xl sm:px-7 sm:py-7">
      <h1 className="text-xl font-extrabold text-[#253D4E] sm:text-2xl md:text-3xl">
        {heading}
      </h1>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[#47525A]">
        <Link to="/" className="transition-colors hover:text-[#0E9F5A]">
          Գլխավոր
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link
          to="/shop"
          className={
            activeCategory
              ? 'transition-colors hover:text-[#0E9F5A]'
              : 'font-semibold text-[#0E9F5A]'
          }
        >
          Խանութ
        </Link>
        {activeCategory && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              to="/shop"
              search={{ category: activeCategory.slug }}
              className={
                activeSubcategory
                  ? 'transition-colors hover:text-[#0E9F5A]'
                  : 'font-semibold text-[#0E9F5A]'
              }
            >
              {activeCategory.name}
            </Link>
          </>
        )}
        {activeSubcategory && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-semibold text-[#0E9F5A]">{activeSubcategory.name}</span>
          </>
        )}
      </div>
    </div>
  )
})
