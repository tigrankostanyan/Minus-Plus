import { Link } from '@tanstack/react-router'
import { CornerDownRight } from 'lucide-react'
import type { Category, Subcategory } from '~/types/shop'

interface ShopSubcategoryPillsProps {
  activeCategory: Category
  activeParentSub: Subcategory
  activeSubcategorySlug?: string
}

export function ShopSubcategoryPills({
  activeCategory,
  activeParentSub,
  activeSubcategorySlug,
}: ShopSubcategoryPillsProps) {
  const childSubs = activeParentSub.subcategories ?? []
  if (childSubs.length === 0) return null

  const isParentDirectSelected = activeSubcategorySlug === activeParentSub.slug

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-[10px] border border-[#D8F3E5] bg-[#F4FBF7] px-3 py-2.5">
      <span className="mr-1 inline-flex items-center gap-1 text-[11.5px] font-bold text-[#0E9F5A]">
        <CornerDownRight className="h-3.5 w-3.5 shrink-0" />
        <span>{activeParentSub.name}՝</span>
      </span>

      <Link
        to="/shop"
        resetScroll={false}
        search={(prev) => ({
          sort: prev.sort,
          maxPrice: prev.maxPrice,
          tags: prev.tags,
          category: activeCategory.slug,
          subcategory: activeParentSub.slug,
        })}
        className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
          isParentDirectSelected
            ? 'border-[#0E9F5A] bg-[#0E9F5A] text-white'
            : 'border-[#D1FAE5] bg-white text-[#374151] hover:border-[#0E9F5A] hover:text-[#0E9F5A]'
        }`}
      >
        <span>Բոլորը</span>
        {activeParentSub.itemCount > 0 && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
              isParentDirectSelected
                ? 'bg-white/20 text-white'
                : 'bg-[#ECFDF5] text-[#0E9F5A]'
            }`}
          >
            {activeParentSub.itemCount}
          </span>
        )}
      </Link>

      {childSubs.map((child) => {
        const isChildSelected = activeSubcategorySlug === child.slug
        return (
          <Link
            key={child.slug}
            to="/shop"
            resetScroll={false}
            search={(prev) => ({
              sort: prev.sort,
              maxPrice: prev.maxPrice,
              tags: prev.tags,
              category: activeCategory.slug,
              subcategory: child.slug,
            })}
            className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
              isChildSelected
                ? 'border-[#0E9F5A] bg-[#0E9F5A] text-white'
                : 'border-[#D1FAE5] bg-white text-[#374151] hover:border-[#0E9F5A] hover:text-[#0E9F5A]'
            }`}
          >
            <span>{child.name}</span>
            {child.itemCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                  isChildSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-[#ECFDF5] text-[#0E9F5A]'
                }`}
              >
                {child.itemCount}
              </span>
            )}
          </Link>
        )
      })}
    </div>
  )
}
