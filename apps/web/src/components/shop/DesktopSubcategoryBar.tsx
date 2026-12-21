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

  const activeParentSub = activeCategory.subcategories.find(
    (s) =>
      s.slug === activeSubcategorySlug ||
      s.subcategories?.some((c) => c.slug === activeSubcategorySlug),
  )
  const childSubs = activeParentSub?.subcategories ?? []

  return (
    <div className="mb-5 hidden space-y-2 lg:block">
      <div className="flex flex-wrap items-center gap-2">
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
        {activeCategory.subcategories.map((sub) => {
          const isSelected = activeParentSub?.slug === sub.slug
          return (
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
                isSelected ? 'btn-primary' : 'btn-milk'
              }`}
            >
              {sub.name} ({sub.itemCount})
            </Link>
          )
        })}
      </div>

      {childSubs.length > 0 && activeParentSub && (
        <div className="flex flex-wrap items-center gap-1.5 pl-1">
          <Link
            to="/shop"
            search={(prev) => ({
              sort: prev.sort,
              maxPrice: prev.maxPrice,
              tags: prev.tags,
              category: activeCategory.slug,
              subcategory: activeParentSub.slug,
            })}
            className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              activeSubcategorySlug === activeParentSub.slug
                ? 'border-[#10B468] bg-[#DEF9EC] text-[#0E9F5A]'
                : 'border-[#E5E7EB] bg-white text-[#4B5862] hover:border-[#BCE3C9]'
            }`}
          >
            Բոլորը ({activeParentSub.itemCount})
          </Link>
          {childSubs.map((child) => (
            <Link
              key={child.slug}
              to="/shop"
              search={(prev) => ({
                sort: prev.sort,
                maxPrice: prev.maxPrice,
                tags: prev.tags,
                category: activeCategory.slug,
                subcategory: child.slug,
              })}
              className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                activeSubcategorySlug === child.slug
                  ? 'border-[#10B468] bg-[#DEF9EC] text-[#0E9F5A]'
                  : 'border-[#E5E7EB] bg-white text-[#4B5862] hover:border-[#BCE3C9]'
              }`}
            >
              {child.name} ({child.itemCount})
            </Link>
          ))}
        </div>
      )}
    </div>
  )
})
