import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ShopCategoryHero } from '~/components/shop/ShopCategoryHero'
import { ShopSubcategoryPills } from '~/components/shop/ShopSubcategoryPills'
import { getSubcategoryImageUrl } from '~/lib/media'
import type { Category, Subcategory } from '~/types/shop'
import { getSubcategoryFallbackIcon } from '~/utils/subcategoryIcons'

interface ShopCategoryStripProps {
  categories: Category[]
  activeCategory?: Category
  activeSubcategory?: Subcategory
  activeSubcategorySlug?: string
  heading: string
  totalCount: number
}

interface StripSubcategoryItem {
  categorySlug: string
  sub: Subcategory
}

export const ShopCategoryStrip = memo(function ShopCategoryStrip({
  categories,
  activeCategory,
  activeSubcategory,
  activeSubcategorySlug,
  heading,
  totalCount,
}: ShopCategoryStripProps) {
  const stripRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const stripItems = useMemo<StripSubcategoryItem[]>(() => {
    if (activeCategory) {
      return (activeCategory.subcategories ?? []).map((sub) => ({
        categorySlug: activeCategory.slug,
        sub,
      }))
    }
    return categories.flatMap((cat) =>
      (cat.subcategories ?? []).map((sub) => ({
        categorySlug: cat.slug,
        sub,
      })),
    )
  }, [activeCategory, categories])

  const activeParentSub = useMemo(() => {
    if (!activeCategory || !activeSubcategorySlug) return undefined
    return activeCategory.subcategories.find(
      (s) =>
        s.slug === activeSubcategorySlug ||
        s.subcategories?.some((c) => c.slug === activeSubcategorySlug),
    )
  }, [activeCategory, activeSubcategorySlug])

  const updateScrollButtons = useCallback(() => {
    const el = stripRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 4)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    updateScrollButtons()
    const el = stripRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateScrollButtons)
    observer.observe(el)
    return () => observer.disconnect()
  }, [stripItems.length, updateScrollButtons])

  const scrollStrip = (direction: -1 | 1) => {
    const el = stripRef.current
    if (!el) return
    el.scrollBy({ left: direction * 360, behavior: 'smooth' })
  }

  return (
    <div className="mb-6 space-y-4">
      <ShopCategoryHero
        activeCategory={activeCategory}
        activeSubcategory={activeSubcategory}
        heading={heading}
        totalCount={totalCount}
      />

      {/* Plus-Minus category filter tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <Link
          to="/shop"
          resetScroll={false}
          search={(prev) => ({
            sort: prev.sort,
            maxPrice: prev.maxPrice,
            tags: prev.tags,
          })}
          className={`shrink-0 whitespace-nowrap rounded-[8px] px-4 py-2 text-xs font-semibold transition-all sm:px-5 sm:py-2.5 sm:text-[13.5px] ${
            !activeCategory
              ? 'pm-btn-gradient text-white shadow-[0_4px_12px_rgba(16,180,104,0.22)]'
              : 'border border-[#E5E7EB] bg-white text-[#1A2433] hover:border-[#10B468] hover:text-[#0E9F5A]'
          }`}
        >
          Բոլոր բաժինները
        </Link>

        {categories.map((cat) => {
          const isActive = activeCategory?.slug === cat.slug
          return (
            <Link
              key={cat.slug}
              to="/shop"
              resetScroll={false}
              search={(prev) => ({
                sort: prev.sort,
                maxPrice: prev.maxPrice,
                tags: prev.tags,
                category: cat.slug,
              })}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] px-4 py-2 text-xs font-semibold transition-all sm:px-5 sm:py-2.5 sm:text-[13.5px] ${
                isActive
                  ? 'pm-btn-gradient text-white shadow-[0_4px_12px_rgba(16,180,104,0.22)]'
                  : 'border border-[#E5E7EB] bg-white text-[#1A2433] hover:border-[#10B468] hover:text-[#0E9F5A]'
              }`}
            >
              <span>{cat.name}</span>
              {cat.itemCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#F3F4F6] text-[#6B7280]'
                  }`}
                >
                  {cat.itemCount}
                </span>
              )}
            </Link>
          )
        })}
      </div>

      {/* Horizontal subcategory card strip with studio images */}
      {stripItems.length > 0 && (
        <div className="relative">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollStrip(-1)}
              aria-label="Նախորդ բաժինները"
              className="absolute -left-1 top-[34px] z-10 hidden h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white/95 text-[#1A2433] shadow-md backdrop-blur-xs transition-colors hover:border-[#0E9F5A] hover:text-[#0E9F5A] sm:flex sm:top-[36px]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}

          <div
            ref={stripRef}
            onScroll={updateScrollButtons}
            className="flex items-start gap-2.5 overflow-x-auto px-0.5 pb-1.5 pt-1 sm:gap-3"
          >
            {stripItems.map(({ categorySlug, sub }) => {
              const isSelected =
                activeParentSub?.slug === sub.slug ||
                activeSubcategorySlug === sub.slug
              const photo =
                getSubcategoryImageUrl(sub.files, 'small') ||
                getSubcategoryImageUrl(sub.files, 'large')
              const fallbackMeta = getSubcategoryFallbackIcon(sub.slug)
              const FallbackIcon = fallbackMeta.icon

              return (
                <Link
                  key={`${categorySlug}-${sub.slug}`}
                  to="/shop"
                  resetScroll={false}
                  search={(prev) => ({
                    sort: prev.sort,
                    maxPrice: prev.maxPrice,
                    tags: prev.tags,
                    category: categorySlug,
                    subcategory: isSelected ? undefined : sub.slug,
                  })}
                  className="group flex w-[88px] shrink-0 flex-col items-center sm:w-[98px]"
                >
                  <div
                    className={`flex h-[84px] w-[84px] items-center justify-center overflow-hidden rounded-[12px] bg-white p-2 transition-all sm:h-[92px] sm:w-[92px] ${
                      isSelected
                        ? 'border-2 border-[#0E9F5A] shadow-[0_4px_14px_rgba(16,180,104,0.18)]'
                        : 'border border-[#EAECEE] shadow-[0_1px_3px_rgba(26,36,51,0.04)] group-hover:border-[#10B468]/50 group-hover:shadow-[0_4px_12px_rgba(26,36,51,0.08)]'
                    }`}
                  >
                    {photo ? (
                      <img
                        src={photo}
                        alt={sub.name}
                        width={92}
                        height={92}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-105"
                      />
                    ) : (
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${fallbackMeta.bg} ${fallbackMeta.color}`}
                      >
                        <FallbackIcon className="h-6 w-6" strokeWidth={1.75} />
                      </div>
                    )}
                  </div>
                  <span
                    className={`mt-1.5 line-clamp-2 text-center text-[11.5px] leading-tight sm:text-[12.5px] ${
                      isSelected
                        ? 'font-bold text-[#0E9F5A]'
                        : 'font-medium text-[#1A2433] group-hover:text-[#0E9F5A]'
                    }`}
                  >
                    {sub.name}
                  </span>
                </Link>
              )
            })}
          </div>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollStrip(1)}
              aria-label="Հաջորդ բաժինները"
              className="absolute -right-1 top-[34px] z-10 hidden h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white/95 text-[#1A2433] shadow-md backdrop-blur-xs transition-colors hover:border-[#0E9F5A] hover:text-[#0E9F5A] sm:flex sm:top-[36px]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* 3rd-level nested child subcategories when an expandable subcategory is active */}
      {activeCategory && activeParentSub && (
        <ShopSubcategoryPills
          activeCategory={activeCategory}
          activeParentSub={activeParentSub}
          activeSubcategorySlug={activeSubcategorySlug}
        />
      )}
    </div>
  )
})
