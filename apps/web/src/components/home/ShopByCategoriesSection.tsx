import { memo, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, BadgePercent, ChevronDown, ChevronUp } from 'lucide-react'
import { CategoryIcon } from '~/components/common/CategoryIcon'
import { CATEGORY_PHOTOS } from '~/constants/categoryPhotos'
import type { Category, Product } from '~/types/shop'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

interface ShopByCategoriesSectionProps {
  categories: Category[]
  products?: Product[]
}

type CategoryTabKey = 'all' | 'household' | 'sweets' | 'organic'

const INTERACTIVE_TABS: Array<{ id: CategoryTabKey; label: string }> = [
  { id: 'all', label: 'Սննդամթերք' },
  { id: 'household', label: 'Տնտեսական' },
  { id: 'sweets', label: 'Քաղցրավենիք' },
  { id: 'organic', label: 'Օրգանական' },
]

const INITIAL_VISIBLE = 11 // + 1 featured green card = 12 cards (2 clean rows of 6)

export const ShopByCategoriesSection = memo(function ShopByCategoriesSection({
  categories,
  products = [],
}: ShopByCategoriesSectionProps) {
  const [activeTab, setActiveTab] = useState<CategoryTabKey>('all')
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

  const activeCategory =
    activeTab === 'all' ? undefined : categories.find((c) => c.slug === activeTab)

  const hasMore = activeTab === 'all' && categories.length > INITIAL_VISIBLE
  const visibleCategories = expanded ? categories : categories.slice(0, INITIAL_VISIBLE)

  return (
    <section aria-label="Գնումներ ըստ բաժինների" className="cv-auto-sm">
      {/* SAS-style interactive rounded rectangular tab row */}
      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        {INTERACTIVE_TABS.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                setActiveTab(tab.id)
                setExpanded(false)
              }}
              className={`rounded-[10px] px-5 py-2.5 text-[14px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#10B468] text-white'
                  : 'bg-white text-[#1A2433] hover:text-[#0E9F5A]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
        <Link
          to="/shop"
          search={{ tab: 'popular' }}
          className="rounded-[10px] bg-white px-5 py-2.5 text-[14px] font-medium text-[#1A2433] transition-colors hover:text-[#0E9F5A]"
        >
          Նորույթ
        </Link>
        <Link
          to="/shop"
          search={{ tab: 'deals' }}
          className="rounded-[10px] bg-white px-5 py-2.5 text-[14px] font-medium text-[#1A2433] transition-colors hover:text-[#0E9F5A]"
        >
          Զեղչեր
        </Link>
      </div>

      {/* Subcategories grid when a specific category tab is selected */}
      {activeCategory ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-3.5 lg:grid-cols-5 xl:grid-cols-6">
          <Link
            to="/shop"
            search={{ category: activeCategory.slug }}
            className="group relative flex h-[98px] items-center justify-between gap-2 overflow-hidden rounded-[8px] bg-gradient-to-br from-[#1FD37F] via-[#10B468] to-[#0E9F5A] px-4 py-3 text-white transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(16,180,104,0.3)]"
          >
            <div className="relative z-10 flex h-full min-w-0 flex-1 flex-col justify-between py-0.5">
              <h3 className="line-clamp-2 text-[14px] font-bold leading-snug">
                {activeCategory.name}
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/90">
                <span>Տեսնել բոլորը ({activeCategory.itemCount})</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>

          {activeCategory.subcategories.map((sub) => {
            const subPhoto =
              subcategoryImageMap.get(sub.slug) || CATEGORY_PHOTOS[activeCategory.slug]
            const isCutout = Boolean(subPhoto?.startsWith('/category-photos/') && subPhoto.endsWith('.jpg'))
            return (
              <Link
                key={sub.slug}
                to="/shop"
                search={{ category: activeCategory.slug, subcategory: sub.slug }}
                className="group flex h-[98px] items-center justify-between gap-2 overflow-hidden rounded-[8px] bg-white px-4 py-2.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(26,36,51,0.08)]"
              >
                <div className="flex h-full min-w-0 flex-1 flex-col justify-between py-1">
                  <h3 className="line-clamp-2 text-[14px] font-bold leading-snug text-[#1A2433] transition-colors group-hover:text-[#0E9F5A]">
                    {sub.name}
                  </h3>
                  <span className="text-[11px] font-medium text-[#8D9299]">
                    {sub.itemCount} ապրանք
                  </span>
                </div>

                {subPhoto ? (
                  <div
                    className={`flex h-[74px] w-[74px] shrink-0 items-center justify-center overflow-hidden ${
                      isCutout ? '' : 'rounded-xl'
                    }`}
                  >
                    <img
                      src={subPhoto}
                      alt={sub.name}
                      width={148}
                      height={148}
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full transition-transform duration-300 group-hover:scale-105 ${
                        isCutout
                          ? 'object-contain mix-blend-multiply'
                          : 'object-cover object-center'
                      }`}
                    />
                  </div>
                ) : (
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${activeCategory.bgClass}`}
                  >
                    <CategoryIcon
                      iconName={activeCategory.iconName}
                      color={activeCategory.accentColor}
                      className="h-7 w-7"
                    />
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      ) : (
        /* All categories 6-column multi-row white horizontal card grid */
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-3.5 lg:grid-cols-5 xl:grid-cols-6">
          <Link
            to="/shop"
            search={{ tab: 'deals' }}
            className="group relative flex h-[98px] items-center justify-between gap-2 overflow-hidden rounded-[8px] bg-gradient-to-br from-[#1FD37F] via-[#10B468] to-[#0E9F5A] px-4 py-3 text-white transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(16,180,104,0.3)]"
          >
            <div className="relative z-10 flex h-full min-w-0 flex-1 flex-col justify-between py-0.5">
              <h3 className="line-clamp-2 text-[14px] font-bold leading-snug">
                Զեղչեր և ակցիաներ
              </h3>
              <span className="text-[11px] font-medium text-white/90">Շահավետ գներ</span>
            </div>
            <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/18 transition-transform duration-300 group-hover:scale-105">
              <BadgePercent className="h-8 w-8 text-white" />
            </div>
          </Link>

          {visibleCategories.map((cat) => {
            const photo = CATEGORY_PHOTOS[cat.slug]
            const isCutout = Boolean(photo?.endsWith('.jpg'))
            return (
              <Link
                key={cat.slug}
                to="/shop"
                search={{ category: cat.slug }}
                className="group flex h-[98px] items-center justify-between gap-2 overflow-hidden rounded-[8px] bg-white px-4 py-2.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(26,36,51,0.08)]"
              >
                <div className="flex h-full min-w-0 flex-1 flex-col justify-between py-1">
                  <h3 className="line-clamp-2 text-[14px] font-bold leading-snug text-[#1A2433] transition-colors group-hover:text-[#0E9F5A]">
                    {cat.shortName}
                  </h3>
                  <span className="text-[11px] font-medium text-[#8D9299]">{cat.itemCount} ապրանք</span>
                </div>

                {photo ? (
                  <div
                    className={`flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden ${
                      isCutout ? '' : 'rounded-xl'
                    }`}
                  >
                    <img
                      src={photo}
                      alt={cat.name}
                      width={152}
                      height={152}
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full transition-transform duration-300 group-hover:scale-105 ${
                        isCutout
                          ? 'object-contain mix-blend-multiply'
                          : 'object-cover object-center'
                      }`}
                    />
                  </div>
                ) : (
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${cat.bgClass}`}
                  >
                    <CategoryIcon
                      iconName={cat.iconName}
                      color={cat.accentColor}
                      className="h-7 w-7"
                    />
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      )}

      {/* Centered white "Ցուցադրել բոլորը ⌄" button matching SAS */}
      {hasMore && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-[10px] bg-white px-7 py-2.5 text-[14px] font-medium text-[#1A2433] transition-colors hover:text-[#0E9F5A] hover:shadow-sm"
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
