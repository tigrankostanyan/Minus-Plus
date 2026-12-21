import { memo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { CategoryIcon } from '~/components/common/CategoryIcon'
import type { Category, CategorySlug } from '~/types/shop'

interface SidebarCategoriesProps {
  categories: Category[]
  activeCategory?: CategorySlug | 'all'
  activeSubcategory?: string
}

function getCountPillStyle(accentColor?: string) {
  const accent = accentColor || '#1FD37F'
  return {
    backgroundColor: `color-mix(in srgb, ${accent} 14%, #FFFFFF)`,
    color: `color-mix(in srgb, ${accent} 76%, #183024)`,
  }
}

export const SidebarCategories = memo(function SidebarCategories({
  categories,
  activeCategory,
  activeSubcategory,
}: SidebarCategoriesProps) {
  const defaultExpanded =
    activeCategory && activeCategory !== 'all' ? activeCategory : undefined
  const [expandedSlug, setExpandedSlug] = useState<string | undefined>(defaultExpanded)
  const [prevActiveCategory, setPrevActiveCategory] = useState(activeCategory)

  if (activeCategory !== prevActiveCategory) {
    setPrevActiveCategory(activeCategory)
    if (activeCategory && activeCategory !== 'all') {
      setExpandedSlug(activeCategory)
    }
  }

  const toggleCategory = (slug: string, isExpanded: boolean) => {
    setExpandedSlug(isExpanded ? undefined : slug)
  }

  return (
    <div className="sidebar-widget">
      <div className="mb-3.5 flex items-center gap-1.5 border-b border-[#EFEFEF] pb-3">
        <h2 className="text-[18px] font-extrabold tracking-[-0.01em] text-[#1D323E]">
          Բաժիններ
        </h2>
        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0 -mt-1" aria-hidden="true">
          <path d="M9.5 16.5C9.5 12.2 10.6 9.5 15.8 6.8C15.4 11.4 13.4 14.5 9.5 16.5Z" fill="#2FA35C" />
          <path d="M9.4 16.5C6.2 14.6 4.4 12.2 4.2 8.4C7.7 9.6 9.2 12.2 9.4 16.5Z" fill="#5CCB6E" />
          <path d="M9.5 17V11.2" stroke="#1E7B42" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </div>
      <ul className="space-y-1.5">
        {categories.map((cat) => {
          const isActive = activeCategory === cat.slug
          const hasSubcategories = cat.subcategories.length > 0
          const isExpanded = hasSubcategories && expandedSlug === cat.slug
          const countPillStyle = getCountPillStyle(cat.accentColor)

          return (
            <li
              key={cat.slug}
              className={`overflow-hidden rounded-2xl border transition-[border-color,background-color,box-shadow] duration-250 ease-out ${
                isActive || isExpanded
                  ? 'border-[#1FD37F]/70 bg-[#F3FBF7] shadow-[0_4px_14px_-8px_rgba(19,97,61,0.28)]'
                  : 'border-transparent bg-white hover:border-[#EAECEB] hover:bg-[#FAFBF9]'
              }`}
            >
              {hasSubcategories ? (
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleCategory(cat.slug, isExpanded)}
                  className="flex w-full items-center justify-between gap-2 px-2 py-2 text-left text-[12.5px] font-semibold text-[#253D4E] hover:text-[#0E9F5A] active:scale-100"
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cat.bgClass} ring-1 ring-inset ring-black/[0.03]`}
                    >
                      <CategoryIcon
                        iconName={cat.iconName}
                        color={cat.accentColor}
                        className="h-6 w-6"
                      />
                    </span>
                    <span
                      className={`line-clamp-2 leading-snug ${
                        isActive || isExpanded ? 'font-bold text-[#0E9F5A]' : ''
                      }`}
                    >
                      {cat.name}
                    </span>
                  </span>

                  <span className="flex shrink-0 items-center gap-1">
                    <span
                      style={countPillStyle}
                      className="rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums"
                    >
                      {cat.itemCount}
                    </span>
                    <ChevronRight
                      className={`h-3.5 w-3.5 text-[#8A99A4] transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
                        isExpanded ? 'rotate-90 text-[#0E9F5A]' : ''
                      }`}
                    />
                  </span>
                </button>
              ) : (
                <Link
                  to="/shop"
                  search={(prev) => ({
                    sort: prev.sort,
                    maxPrice: prev.maxPrice,
                    tags: prev.tags,
                    category: cat.slug,
                  })}
                  className="flex items-center justify-between gap-2 px-2 py-2 text-[12.5px] font-semibold text-[#253D4E] hover:text-[#0E9F5A]"
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cat.bgClass} ring-1 ring-inset ring-black/[0.03]`}
                    >
                      <CategoryIcon
                        iconName={cat.iconName}
                        color={cat.accentColor}
                        className="h-6 w-6"
                      />
                    </span>
                    <span
                      className={`line-clamp-2 leading-snug ${isActive ? 'font-bold text-[#0E9F5A]' : ''}`}
                    >
                      {cat.name}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <span
                      style={countPillStyle}
                      className="rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums"
                    >
                      {cat.itemCount}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-[#8A99A4]" />
                  </span>
                </Link>
              )}

              {hasSubcategories && (
                <div
                  aria-hidden={!isExpanded}
                  inert={!isExpanded || undefined}
                  className={`grid transition-[grid-template-rows,opacity] duration-[420ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
                    isExpanded
                      ? 'grid-rows-[1fr] opacity-100'
                      : 'pointer-events-none grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="min-h-0 overflow-hidden">
                    <ul
                      className={`space-y-1 rounded-b-2xl border-t border-[#CBEAD9]/70 bg-white px-2.5 py-2 transition-transform duration-[420ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
                        isExpanded ? 'translate-y-0' : '-translate-y-1.5'
                      }`}
                    >
                      <li>
                        <Link
                          to="/shop"
                          search={(prev) => ({
                            sort: prev.sort,
                            maxPrice: prev.maxPrice,
                            tags: prev.tags,
                            category: cat.slug,
                          })}
                          className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                            isActive && !activeSubcategory
                              ? 'bg-[#DEF9EC] font-bold text-[#0E9F5A]'
                              : 'font-medium text-[#4B5862] hover:bg-[#F3FBF7] hover:text-[#0E9F5A]'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                isActive && !activeSubcategory ? 'bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468]' : 'bg-[#CBEAD9]'
                              }`}
                            />
                            <span className="truncate">Բոլորը</span>
                          </span>
                          <span className="text-[10px] font-semibold text-[#47525A]">
                            {cat.itemCount}
                          </span>
                        </Link>
                      </li>
                      {cat.subcategories.map((sub) => {
                        const hasChildren = (sub.subcategories?.length ?? 0) > 0
                        const childActive = Boolean(
                          isActive &&
                            hasChildren &&
                            sub.subcategories!.some((c) => c.slug === activeSubcategory),
                        )
                        const subActive = isActive && activeSubcategory === sub.slug
                        return (
                          <li key={sub.slug}>
                            <Link
                              to="/shop"
                              search={(prev) => ({
                                sort: prev.sort,
                                maxPrice: prev.maxPrice,
                                tags: prev.tags,
                                category: cat.slug,
                                subcategory: sub.slug,
                              })}
                              className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                                subActive || childActive
                                  ? 'bg-[#DEF9EC] font-bold text-[#0E9F5A]'
                                  : 'font-medium text-[#4B5862] hover:bg-[#F3FBF7] hover:text-[#0E9F5A]'
                              }`}
                            >
                              <span className="flex items-center gap-2 truncate">
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                    subActive || childActive
                                      ? 'bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468]'
                                      : 'bg-[#CBEAD9]'
                                  }`}
                                />
                                <span className="truncate">{sub.name}</span>
                              </span>
                              <span className="text-[10px] font-semibold text-[#47525A]">
                                {sub.itemCount}
                              </span>
                            </Link>
                            {hasChildren && (
                              <ul className="ml-3.5 mt-0.5 space-y-0.5 border-l border-[#CBEAD9]/70 pl-2">
                                {sub.subcategories!.map((child) => {
                                  const isChildActive =
                                    isActive && activeSubcategory === child.slug
                                  return (
                                    <li key={child.slug}>
                                      <Link
                                        to="/shop"
                                        search={(prev) => ({
                                          sort: prev.sort,
                                          maxPrice: prev.maxPrice,
                                          tags: prev.tags,
                                          category: cat.slug,
                                          subcategory: child.slug,
                                        })}
                                        className={`flex items-center justify-between rounded-md px-2 py-1 text-[11px] transition-colors ${
                                          isChildActive
                                            ? 'bg-[#DEF9EC] font-bold text-[#0E9F5A]'
                                            : 'font-medium text-[#6B7682] hover:bg-[#F3FBF7] hover:text-[#0E9F5A]'
                                        }`}
                                      >
                                        <span className="truncate">{child.name}</span>
                                        <span className="text-[10px] font-semibold text-[#6B7682]">
                                          {child.itemCount}
                                        </span>
                                      </Link>
                                    </li>
                                  )
                                })}
                              </ul>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
})
