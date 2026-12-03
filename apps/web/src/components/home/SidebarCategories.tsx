import { memo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { CategoryIcon } from '~/components/common/CategoryIcon'
import type { Category, CategorySlug } from '~/types/shop'

interface SidebarCategoriesProps {
  categories: Category[]
  activeCategory?: CategorySlug | 'all'
  activeSubcategory?: string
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
      <h2 className="widget-title">Բաժիններ</h2>
      <ul className="space-y-2">
        {categories.map((cat) => {
          const isActive = activeCategory === cat.slug
          const hasSubcategories = cat.subcategories.length > 0
          const isExpanded = hasSubcategories && expandedSlug === cat.slug

          return (
            <li
              key={cat.slug}
              className={`overflow-hidden rounded-2xl border transition-[border-color,background-color,box-shadow] duration-300 ease-out ${
                isActive || isExpanded
                  ? 'border-[#3BB77E] bg-[#F3FBF7] shadow-2xs'
                  : 'border-[#ECECEC] bg-white hover:border-[#BCE3C9]'
              }`}
            >
              {hasSubcategories ? (
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleCategory(cat.slug, isExpanded)}
                  className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs font-semibold text-[#253D4E] hover:text-[#18754B] active:scale-100"
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${cat.bgClass}`}
                    >
                      <CategoryIcon
                        iconName={cat.iconName}
                        color={cat.accentColor}
                        className="h-4 w-4"
                      />
                    </span>
                    <span
                      className={`line-clamp-2 leading-tight ${
                        isActive || isExpanded ? 'font-bold text-[#18754B]' : ''
                      }`}
                    >
                      {cat.name}
                    </span>
                  </span>

                  <span
                    className={`flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-bold transition-colors duration-300 ${
                      isExpanded
                        ? 'bg-[#DEF9EC] text-[#18754B]'
                        : 'bg-white/90 text-[#18754B]'
                    }`}
                  >
                    <span>{cat.itemCount}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-[420ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
                        isExpanded ? 'rotate-180' : ''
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
                  className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-semibold text-[#253D4E] hover:text-[#18754B]"
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${cat.bgClass}`}
                    >
                      <CategoryIcon
                        iconName={cat.iconName}
                        color={cat.accentColor}
                        className="h-4 w-4"
                      />
                    </span>
                    <span
                      className={`line-clamp-2 leading-tight ${isActive ? 'font-bold text-[#18754B]' : ''}`}
                    >
                      {cat.name}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center rounded-lg bg-white/90 px-2 py-1 text-[11px] font-bold text-[#18754B]">
                    {cat.itemCount}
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
                              ? 'bg-[#DEF9EC] font-bold text-[#18754B]'
                              : 'font-medium text-[#4B5862] hover:bg-[#F3FBF7] hover:text-[#18754B]'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                isActive && !activeSubcategory ? 'bg-[#1B7A4E]' : 'bg-[#CBEAD9]'
                              }`}
                            />
                            <span className="truncate">Բոլորը</span>
                          </span>
                          <span className="text-[10px] font-semibold text-[#59656E]">
                            {cat.itemCount}
                          </span>
                        </Link>
                      </li>
                      {cat.subcategories.map((sub) => {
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
                                subActive
                                  ? 'bg-[#DEF9EC] font-bold text-[#18754B]'
                                  : 'font-medium text-[#4B5862] hover:bg-[#F3FBF7] hover:text-[#18754B]'
                              }`}
                            >
                              <span className="flex items-center gap-2 truncate">
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                    subActive ? 'bg-[#1B7A4E]' : 'bg-[#CBEAD9]'
                                  }`}
                                />
                                <span className="truncate">{sub.name}</span>
                              </span>
                              <span className="text-[10px] font-semibold text-[#59656E]">
                                {sub.itemCount}
                              </span>
                            </Link>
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
