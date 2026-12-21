import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import { CategoryIcon } from '~/components/common/CategoryIcon'
import type { Category, CategorySlug } from '~/types/shop'

interface MobileCategoryStripProps {
  categories: Category[]
  activeCategorySlug?: CategorySlug
  activeCategory?: Category
  activeSubcategorySlug?: string
}

export const MobileCategoryStrip = memo(function MobileCategoryStrip({
  categories,
  activeCategorySlug,
  activeCategory,
  activeSubcategorySlug,
}: MobileCategoryStripProps) {
  return (
    <div className="mb-3.5 rounded-2xl border border-[#ECECEC] bg-white p-2.5 sm:mb-4 sm:p-3 lg:hidden">
      <div className="relative">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pr-6">
          <Link
            to="/shop"
            search={(prev) => ({
              sort: prev.sort,
              maxPrice: prev.maxPrice,
              tags: prev.tags,
            })}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
              !activeCategorySlug
                ? 'bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] text-white shadow-xs'
                : 'border border-[#ECECEC] bg-[#F8FAF9] text-[#253D4E] hover:border-[#BCE3C9]'
            }`}
          >
            <span>Բոլոր բաժինները</span>
          </Link>

          {categories.map((cat) => {
            const active = activeCategorySlug === cat.slug
            return (
              <Link
                key={cat.slug}
                to="/shop"
                search={(prev) => ({
                  sort: prev.sort,
                  maxPrice: prev.maxPrice,
                  tags: prev.tags,
                  category: cat.slug,
                })}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  active
                    ? 'bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] text-white shadow-xs'
                    : 'border border-[#ECECEC] bg-[#F8FAF9] text-[#253D4E] hover:border-[#BCE3C9]'
                }`}
              >
                <CategoryIcon
                  iconName={cat.iconName}
                  color={active ? '#FFFFFF' : cat.accentColor}
                  className="h-3.5 w-3.5 shrink-0"
                />
                <span>{cat.shortName}</span>
                <span className={`text-[10px] ${active ? 'text-white/85' : 'text-[#47525A]'}`}>
                  ({cat.itemCount})
                </span>
              </Link>
            )
          })}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-white to-transparent"
        />
      </div>

      {activeCategory && activeCategory.subcategories.length > 0 && (
        <div className="relative mt-2.5 border-t border-[#F0F4F2] pt-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pr-6 sm:flex-wrap sm:overflow-visible sm:pr-0">
            <span className="mr-1 shrink-0 whitespace-nowrap text-[11px] font-bold text-[#47525A]">
              Ենթաբաժիններ՝
            </span>
            <Link
              to="/shop"
              search={(prev) => ({
                sort: prev.sort,
                maxPrice: prev.maxPrice,
                tags: prev.tags,
                category: activeCategory.slug,
              })}
              className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] transition-all ${
                !activeSubcategorySlug
                  ? 'border-[#1FD37F] bg-[#DEF9EC] font-bold text-[#0E9F5A]'
                  : 'border-[#ECECEC] bg-[#F8FAF9] font-medium text-[#4B5862] hover:border-[#BCE3C9]'
              }`}
            >
              Բոլորը
            </Link>
            {activeCategory.subcategories.map((sub) => {
              const isSelected =
                activeSubcategorySlug === sub.slug ||
                Boolean(sub.subcategories?.some((c) => c.slug === activeSubcategorySlug))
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
                  className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] transition-all ${
                    isSelected
                      ? 'border-[#1FD37F] bg-[#DEF9EC] font-bold text-[#0E9F5A]'
                      : 'border-[#ECECEC] bg-[#F8FAF9] font-medium text-[#4B5862] hover:border-[#BCE3C9]'
                  }`}
                >
                  {sub.name} ({sub.itemCount})
                </Link>
              )
            })}
          </div>
          {(() => {
            const activeParent = activeCategory.subcategories.find(
              (s) =>
                s.slug === activeSubcategorySlug ||
                s.subcategories?.some((c) => c.slug === activeSubcategorySlug),
            )
            const children = activeParent?.subcategories ?? []
            if (!activeParent || children.length === 0) return null
            return (
              <div className="mt-2 flex items-center gap-1.5 overflow-x-auto border-t border-[#F0F4F2] pt-2 pr-6 sm:flex-wrap sm:overflow-visible sm:pr-0">
                <Link
                  to="/shop"
                  search={(prev) => ({
                    sort: prev.sort,
                    maxPrice: prev.maxPrice,
                    tags: prev.tags,
                    category: activeCategory.slug,
                    subcategory: activeParent.slug,
                  })}
                  className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] transition-all ${
                    activeSubcategorySlug === activeParent.slug
                      ? 'border-[#1FD37F] bg-[#DEF9EC] font-bold text-[#0E9F5A]'
                      : 'border-[#ECECEC] bg-white font-medium text-[#4B5862]'
                  }`}
                >
                  Բոլորը
                </Link>
                {children.map((child) => (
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
                    className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] transition-all ${
                      activeSubcategorySlug === child.slug
                        ? 'border-[#1FD37F] bg-[#DEF9EC] font-bold text-[#0E9F5A]'
                        : 'border-[#ECECEC] bg-white font-medium text-[#4B5862]'
                    }`}
                  >
                    {child.name} ({child.itemCount})
                  </Link>
                ))}
              </div>
            )
          })()}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 top-2.5 w-7 bg-gradient-to-l from-white to-transparent sm:hidden"
          />
        </div>
      )}
    </div>
  )
})
