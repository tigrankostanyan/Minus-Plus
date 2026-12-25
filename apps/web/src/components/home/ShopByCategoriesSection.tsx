import { memo, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react'
import { getCategoryImageUrl, getSubcategoryImageUrl } from '~/lib/media'
import type { Category, Product } from '~/types/shop'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { getSubcategoryFallbackIcon } from '~/utils/subcategoryIcons'

interface ShopByCategoriesSectionProps {
  categories: Category[]
  products?: Product[]
  hasDeals?: boolean
}

const INITIAL_SUBCATEGORIES_VISIBLE = 11

export const ShopByCategoriesSection = memo(function ShopByCategoriesSection({
  categories,
  products = [],
  hasDeals,
}: ShopByCategoriesSectionProps) {
  const defaultTab = categories[0]?.slug ?? ''
  const [activeTab, setActiveTab] = useState<string>(defaultTab)
  const [expanded, setExpanded] = useState(false)

  const subcategoryImageMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of products) {
      if (p.subcategory && p.image && !map.has(p.subcategory)) {
        map.set(p.subcategory, optimizeImageUrl(p.image, IMAGE_WIDTHS.card))
      }
    }
    return map
  }, [products])

  if (categories.length === 0) return null

  const effectiveTab = categories.some((c) => c.slug === activeTab)
    ? activeTab
    : categories[0].slug

  const activeCategory =
    categories.find((c) => c.slug === effectiveTab) ?? categories[0]

  const showDealsTab =
    hasDeals ?? products.some((p) => Boolean(p.oldPrice && p.oldPrice > p.price))

  const allSubcategories = activeCategory.subcategories ?? []
  const hasMore = allSubcategories.length > INITIAL_SUBCATEGORIES_VISIBLE
  const visibleSubcategories = expanded
    ? allSubcategories
    : allSubcategories.slice(0, INITIAL_SUBCATEGORIES_VISIBLE)

  const categoryFallbackPhoto =
    getCategoryImageUrl(activeCategory.files, 'small') ||
    getCategoryImageUrl(activeCategory.files, 'large')

  return (
    <section aria-label="Գնումներ ըստ բաժինների">
      <h2 className="sr-only">Գնումներ ըստ բաժինների</h2>

      {/* SAS-style compact category & quick-filter tab row */}
      <div className="relative mb-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pr-6 sm:flex-wrap sm:gap-2.5 sm:overflow-visible sm:pb-0 sm:pr-0">
          {categories.map((cat) => {
            const isActive = effectiveTab === cat.slug
            return (
              <button
                key={cat.slug}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setActiveTab(cat.slug)
                  setExpanded(false)
                }}
                className={`shrink-0 whitespace-nowrap rounded-[8px] px-4 py-2 text-xs font-semibold transition-all duration-150 sm:px-4.5 sm:py-2 sm:text-[13.5px] ${
                  isActive
                    ? 'pm-btn-gradient text-white shadow-[0_3px_10px_rgba(16,180,104,0.22)]'
                    : 'bg-white text-[#1A2433] hover:text-[#0E9F5A] hover:shadow-[0_2px_6px_rgba(26,36,51,0.06)]'
                }`}
              >
                {cat.name}
              </button>
            )
          })}

          <Link
            to="/shop"
            search={{ tab: 'new' }}
            className="shrink-0 whitespace-nowrap rounded-[8px] bg-white px-4 py-2 text-xs font-semibold text-[#1A2433] transition-all duration-150 hover:text-[#0E9F5A] hover:shadow-[0_2px_6px_rgba(26,36,51,0.06)] sm:px-4.5 sm:py-2 sm:text-[13.5px]"
          >
            Նորույթ
          </Link>

          {showDealsTab && (
            <Link
              to="/shop"
              search={{ tab: 'deals' }}
              className="shrink-0 whitespace-nowrap rounded-[8px] bg-white px-4 py-2 text-xs font-semibold text-[#1A2433] transition-all duration-150 hover:text-[#0E9F5A] hover:shadow-[0_2px_6px_rgba(26,36,51,0.06)] sm:px-4.5 sm:py-2 sm:text-[13.5px]"
            >
              Զեղչեր
            </Link>
          )}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#F3F3F3] to-transparent sm:hidden"
        />
      </div>

      {/* 6-column sleek horizontal subcategory card grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5 xl:grid-cols-6">
        {/* Featured first card for the active category */}
        <Link
          to="/shop"
          search={{ category: activeCategory.slug }}
          className="group relative flex h-[80px] items-center justify-between gap-2 overflow-hidden rounded-[9px] bg-gradient-to-br from-[#1FD37F] via-[#10B468] to-[#0E9F5A] px-3 py-2.5 text-white transition-shadow duration-300 ease-out hover:shadow-[0_6px_18px_rgba(16,180,104,0.28)] sm:h-[90px] sm:px-3.5 sm:py-2.5"
        >
          <div className="relative z-10 flex h-full min-w-0 flex-1 flex-col justify-between">
            <h3 className="line-clamp-2 text-[12.5px] font-bold leading-tight sm:text-[13.5px]">
              {activeCategory.name}
            </h3>
            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-white/95 sm:text-[11px]">
              <span className="truncate">
                {activeCategory.itemCount > 0
                  ? `Բոլորը (${activeCategory.itemCount})`
                  : 'Տեսնել բոլորը'}
              </span>
              <ArrowRight className="h-3 w-3 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
          {categoryFallbackPhoto && (
            <div className="relative z-10 hidden h-13 w-13 shrink-0 items-center justify-center rounded-lg bg-white/15 p-1 backdrop-blur-[2px] min-[420px]:flex sm:h-[64px] sm:w-[64px]">
              <img
                src={categoryFallbackPhoto}
                alt={activeCategory.name}
                width={128}
                height={128}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-contain drop-shadow-sm transition-transform duration-300 group-hover:scale-105"
              />
            </div>
          )}
        </Link>

        {/* Subcategory cards */}
        {visibleSubcategories.map((sub) => {
          const ownSubPhoto =
            getSubcategoryImageUrl(sub.files, 'small') ||
            getSubcategoryImageUrl(sub.files, 'large')
          const subPhoto = ownSubPhoto || subcategoryImageMap.get(sub.slug)
          const isStudioCutout = Boolean(ownSubPhoto)
          const fallbackMeta = getSubcategoryFallbackIcon(sub.slug)
          const FallbackIcon = fallbackMeta.icon

          return (
            <Link
              key={sub.slug}
              to="/shop"
              search={{ category: activeCategory.slug, subcategory: sub.slug }}
              className="group flex h-[80px] items-center justify-between gap-1.5 overflow-hidden rounded-[9px] bg-white py-1.5 pl-3 pr-2 transition-shadow duration-300 ease-out hover:shadow-[0_6px_18px_rgba(26,36,51,0.08)] sm:h-[90px] sm:gap-2 sm:py-1.5 sm:pl-3.5 sm:pr-2"
            >
              <div className="flex h-full min-w-0 flex-1 flex-col justify-between py-1">
                <h3 className="line-clamp-3 text-[11.5px] font-semibold leading-[1.25] text-[#1A2433] transition-colors group-hover:text-[#0E9F5A] sm:text-[12.5px]">
                  {sub.name}
                </h3>
                {sub.itemCount > 0 && (
                  <span className="text-[10px] font-medium leading-none text-[#6B7280] sm:text-[10.5px]">
                    {sub.itemCount} ապրանք
                  </span>
                )}
              </div>

              {subPhoto ? (
                <div
                  className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden sm:h-[78px] sm:w-[78px] ${
                    isStudioCutout ? '' : 'rounded-lg'
                  }`}
                >
                  <img
                    src={subPhoto}
                    alt={sub.name}
                    width={156}
                    height={156}
                    loading="lazy"
                    decoding="async"
                    className={`h-full w-full transition-transform duration-300 ${
                      isStudioCutout
                        ? 'scale-[1.06] object-contain mix-blend-multiply group-hover:scale-[1.12]'
                        : 'object-cover object-center group-hover:scale-105'
                    }`}
                  />
                </div>
              ) : (
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 sm:h-14 sm:w-14 ${fallbackMeta.bg} ${fallbackMeta.color}`}
                >
                  <FallbackIcon className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.75} />
                </div>
              )}
            </Link>
          )
        })}
      </div>

      {/* SAS-style compact "Show all" toggle button */}
      {hasMore && (
        <div className="mt-4 flex justify-center sm:mt-5">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-white px-6 py-2 text-[13px] font-semibold text-[#1A2433] shadow-[0_1px_4px_rgba(26,36,51,0.06)] transition-all duration-150 hover:text-[#0E9F5A] hover:shadow-[0_4px_10px_rgba(26,36,51,0.08)]"
          >
            <span>{expanded ? 'Փակել' : 'Ցուցադրել բոլորը'}</span>
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      )}
    </section>
  )
})
