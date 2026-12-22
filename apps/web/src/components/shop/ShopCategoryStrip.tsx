import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Package } from 'lucide-react'
import { ShopCategoryHero } from '~/components/shop/ShopCategoryHero'
import { ShopSubcategoryPills } from '~/components/shop/ShopSubcategoryPills'
import { getCategoryImageUrl } from '~/lib/media'
import type { Category, Subcategory } from '~/types/shop'

interface ShopCategoryStripProps {
  categories: Category[]
  activeCategory?: Category
  activeSubcategory?: Subcategory
  activeSubcategorySlug?: string
  heading: string
  totalCount: number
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
  }, [categories.length, updateScrollButtons])

  const scrollStrip = (direction: -1 | 1) => {
    const el = stripRef.current
    if (!el) return
    el.scrollBy({ left: direction * 320, behavior: 'smooth' })
  }

  return (
    <div className="mb-6 space-y-4">
      <ShopCategoryHero
        activeCategory={activeCategory}
        activeSubcategory={activeSubcategory}
        heading={heading}
        totalCount={totalCount}
      />

      <div className="relative">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollStrip(-1)}
            aria-label="Նախորդ բաժինները"
            className="absolute left-0 top-[34px] z-10 hidden h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-white/95 text-[#1A2433] shadow-sm backdrop-blur-xs transition-colors hover:border-[#0E9F5A] hover:text-[#0E9F5A] sm:flex sm:top-[38px]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <div
          ref={stripRef}
          onScroll={updateScrollButtons}
          className="mx-auto flex w-fit max-w-full items-start gap-2.5 overflow-x-auto px-1 pb-1 pt-1.5 sm:gap-3.5"
        >
          {categories.map((cat) => {
            const isActive = activeCategory?.slug === cat.slug
            const photo =
              getCategoryImageUrl(cat.files, 'small') ||
              getCategoryImageUrl(cat.files, 'large')
            const isCutout = Boolean(photo && /\.(jpe?g)$/i.test(photo))

            return (
              <Link
                key={cat.slug}
                to="/shop"
                resetScroll={false}
                search={(prev) => ({
                  sort: prev.sort,
                  maxPrice: prev.maxPrice,
                  tags: prev.tags,
                  category: isActive ? undefined : cat.slug,
                })}
                className="group flex w-[82px] shrink-0 flex-col items-center sm:w-[92px]"
              >
                <div
                  className={`flex h-[82px] w-[82px] items-center justify-center overflow-hidden rounded-[10px] transition-all sm:h-[92px] sm:w-[92px] ${
                    isCutout ? 'p-2' : ''
                  } ${
                    isActive
                      ? 'border-2 border-[#0E9F5A] bg-[#ECF9F2]'
                      : 'border border-transparent bg-[#EEF2F6] group-hover:bg-[#E4E9F0]'
                  }`}
                >
                  {photo ? (
                    <img
                      src={photo}
                      alt={cat.name}
                      width={92}
                      height={92}
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full transition-transform duration-200 group-hover:scale-105 ${
                        isCutout ? 'object-contain mix-blend-multiply' : 'object-cover'
                      }`}
                    />
                  ) : (
                    <Package className="h-8 w-8 text-[#0E9F5A]" />
                  )}
                </div>
                <span
                  className={`mt-1.5 line-clamp-2 text-center text-xs leading-tight sm:text-[13px] ${
                    isActive
                      ? 'font-bold text-[#0E9F5A]'
                      : 'font-medium text-[#1A2433] group-hover:text-[#0E9F5A]'
                  }`}
                >
                  {cat.name}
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
            className="absolute right-0 top-[34px] z-10 hidden h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-white/95 text-[#1A2433] shadow-sm backdrop-blur-xs transition-colors hover:border-[#0E9F5A] hover:text-[#0E9F5A] sm:flex sm:top-[38px]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      {activeCategory && activeCategory.subcategories.length > 0 && (
        <ShopSubcategoryPills
          activeCategory={activeCategory}
          activeSubcategorySlug={activeSubcategorySlug}
        />
      )}
    </div>
  )
})
