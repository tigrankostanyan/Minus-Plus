import { Link } from '@tanstack/react-router'
import { CornerDownRight } from 'lucide-react'
import { getSubcategoryImageUrl } from '~/lib/media'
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
  const isParentDirectSelected = Boolean(
    activeParentSub && activeSubcategorySlug === activeParentSub.slug,
  )

  return (
    <div className="rounded-[12px] border border-[#EAECEE] bg-white p-3.5 sm:p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
          {activeCategory.name} · ենթաբաժիններ
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          to="/shop"
          resetScroll={false}
          search={(prev) => ({
            sort: prev.sort,
            maxPrice: prev.maxPrice,
            tags: prev.tags,
            category: activeCategory.slug,
          })}
          className={`inline-flex items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-all ${
            !activeSubcategorySlug
              ? 'pm-btn-gradient border-transparent text-white shadow-xs'
              : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#374151] hover:border-[#10B468] hover:bg-white hover:text-[#10B468]'
          }`}
        >
          <span>Բոլորը</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
              !activeSubcategorySlug
                ? 'bg-white/20 text-white'
                : 'bg-[#E5E7EB]/80 text-[#6B7280]'
            }`}
          >
            {activeCategory.itemCount}
          </span>
        </Link>

        {activeCategory.subcategories.map((sub) => {
          const isSelected = activeParentSub?.slug === sub.slug
          const subImg =
            getSubcategoryImageUrl(sub.files, 'small') ||
            getSubcategoryImageUrl(sub.files, 'large')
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
              className={`inline-flex items-center gap-2 rounded-[10px] border py-1.5 pr-3 text-xs font-semibold transition-all ${
                subImg ? 'pl-1.5' : 'pl-3.5'
              } ${
                isSelected
                  ? 'pm-btn-gradient border-transparent text-white shadow-xs'
                  : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#374151] hover:border-[#10B468] hover:bg-white hover:text-[#10B468]'
              }`}
            >
              {subImg && (
                <img
                  src={subImg}
                  alt=""
                  width={24}
                  height={24}
                  loading="lazy"
                  decoding="async"
                  className="h-6 w-6 shrink-0 rounded-[6px] object-cover"
                />
              )}
              <span>{sub.name}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-[#E5E7EB]/80 text-[#6B7280]'
                }`}
              >
                {sub.itemCount}
              </span>
            </Link>
          )
        })}
      </div>

      {childSubs.length > 0 && activeParentSub && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-[10px] border border-[#D8F3E5] bg-[#F4FBF7] px-3 py-2.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#0E9F5A]">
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
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                isParentDirectSelected
                  ? 'bg-white/20 text-white'
                  : 'bg-[#ECFDF5] text-[#0E9F5A]'
              }`}
            >
              {activeParentSub.itemCount}
            </span>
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
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                    isChildSelected
                      ? 'bg-white/20 text-white'
                      : 'bg-[#ECFDF5] text-[#0E9F5A]'
                  }`}
                >
                  {child.itemCount}
                </span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
