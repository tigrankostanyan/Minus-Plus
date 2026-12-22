import { Link } from '@tanstack/react-router'
import type { Category } from '~/types/shop'

interface ShopSubcategoryPillsProps {
  activeCategory: Category
  activeSubcategorySlug?: string
}

export function ShopSubcategoryPills({
  activeCategory,
  activeSubcategorySlug,
}: ShopSubcategoryPillsProps) {
  const activeParentSub = activeCategory.subcategories.find(
    (s) =>
      s.slug === activeSubcategorySlug ||
      s.subcategories?.some((c) => c.slug === activeSubcategorySlug),
  )
  const childSubs = activeParentSub?.subcategories ?? []

  return (
    <div className="space-y-2">
      <div className="relative">
        <div className="mx-auto flex w-fit max-w-full items-center gap-2 overflow-x-auto px-1 pb-1 pr-6 sm:pr-1">
          <Link
            to="/shop"
            resetScroll={false}
            search={(prev) => ({
              sort: prev.sort,
              maxPrice: prev.maxPrice,
              tags: prev.tags,
              category: activeCategory.slug,
            })}
            className={`shrink-0 whitespace-nowrap rounded-[8px] border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 ${
              !activeSubcategorySlug
                ? 'pm-btn-gradient border-transparent text-white'
                : 'border-[#E5E7EB] bg-white text-[#374151] hover:border-[#10B468] hover:text-[#10B468]'
            }`}
          >
            Բոլորը ({activeCategory.itemCount})
          </Link>
          {activeCategory.subcategories.map((sub) => {
            const isSelected = activeParentSub?.slug === sub.slug
            return (
              <Link
                key={sub.slug}
                to="/shop"
                resetScroll={false}
                search={(prev) => ({
                  sort: prev.sort,
                  maxPrice: prev.maxPrice,
                  tags: prev.tags,
                  category: activeCategory.slug,
                  subcategory: sub.slug,
                })}
                className={`shrink-0 whitespace-nowrap rounded-[8px] border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 ${
                  isSelected
                    ? 'pm-btn-gradient border-transparent text-white'
                    : 'border-[#E5E7EB] bg-white text-[#374151] hover:border-[#10B468] hover:text-[#10B468]'
                }`}
              >
                {sub.name}
                <span className={`ml-1 ${isSelected ? 'text-white/80' : 'text-[#9CA3AF]'}`}>
                  {sub.itemCount}
                </span>
              </Link>
            )
          })}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent sm:hidden"
        />
      </div>

      {childSubs.length > 0 && activeParentSub && (
        <div className="relative">
          <div className="mx-auto flex w-fit max-w-full items-center gap-1.5 overflow-x-auto px-1 pb-1 pr-6 sm:pr-1">
            {childSubs.map((child) => (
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
                className={`shrink-0 whitespace-nowrap rounded-[8px] border px-3 py-1 text-[11.5px] font-medium transition-colors ${
                  activeSubcategorySlug === child.slug
                    ? 'border-[#0E9F5A] bg-[#ECF9F2] font-semibold text-[#0E9F5A]'
                    : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#D1D5DB]'
                }`}
              >
                {child.name} ({child.itemCount})
              </Link>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent sm:hidden"
          />
        </div>
      )}
    </div>
  )
}
