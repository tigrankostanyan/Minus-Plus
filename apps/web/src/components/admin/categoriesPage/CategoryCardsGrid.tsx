import { ChevronRight, Layers, Package, Pencil, Trash2 } from 'lucide-react'
import { StatusPill } from '~/components/admin/AdminUi'
import { getCategoryImageUrl } from '~/lib/media'
import type { AdminCategory } from '~/services/adminApi'

interface CategoryCardsGridProps {
  categories: AdminCategory[]
  onSelectCategory: (slug: string) => void
  onEditCategory: (category: AdminCategory) => void
  onDeleteCategory: (category: AdminCategory) => void
}

export function CategoryCardsGrid({
  categories,
  onSelectCategory,
  onEditCategory,
  onDeleteCategory,
}: CategoryCardsGridProps) {
  if (categories.length === 0) {
    return (
      <div className="p-12 text-center">
        <p className="text-sm font-semibold text-[#4B5563]">
          Կատեգորիաներ չեն գտնվել
        </p>
        <p className="mt-1 text-xs text-[#6B7280]">
          Փոխեք որոնման հարցումը կամ ավելացրեք նոր կատեգորիա
        </p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {categories.map((cat) => {
        const subCount = cat.subcategories.length
        const prodCount = cat.itemCount
        const catImg =
          getCategoryImageUrl(cat.files, 'small') ||
          getCategoryImageUrl(cat.files, 'large')
        const isCutout = catImg ? /\.(jpe?g)$/i.test(catImg) : false

        return (
          <div
            key={cat.dbId}
            role="button"
            tabIndex={0}
            onClick={() => onSelectCategory(cat.slug)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelectCategory(cat.slug)
              }
            }}
            className="group flex cursor-pointer flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-[#A8EDCC] hover:shadow-[0_12px_28px_-10px_rgba(16,185,129,0.2)] focus:border-[#10B468] focus:outline-none"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]">
                  {catImg ? (
                    <img
                      src={catImg}
                      alt={cat.name}
                      className={`h-full w-full ${
                        isCutout
                          ? 'object-contain p-1.5 mix-blend-multiply'
                          : 'object-cover'
                      }`}
                    />
                  ) : (
                    <Package className="h-8 w-8 text-[#10B468]" />
                  )}
                </div>
                <StatusPill tone={cat.isActive ? 'emerald' : 'amber'}>
                  {cat.isActive ? 'Ակտիվ' : 'Անջատված'}
                </StatusPill>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2">
                <h3 className="truncate text-sm font-extrabold text-[#1A2433] transition-colors group-hover:text-[#0E9F5A]">
                  {cat.name}
                </h3>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0E9F5A]" />
              </div>

              <div className="mt-2.5 inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-semibold text-[#334155]">
                <Layers className="h-3.5 w-3.5 text-[#10B468]" />
                <span>
                  {subCount > 0
                    ? `${subCount} ենթակատեգորիա · ${prodCount} ապրանք`
                    : `${prodCount} ապրանք`}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onEditCategory(cat)
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E9F5A] hover:underline"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Խմբագրել</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onDeleteCategory(cat)
                }}
                className="rounded-lg p-1.5 text-[#9CA3AF] transition-colors hover:bg-rose-50 hover:text-rose-600"
                aria-label={`Ջնջել ${cat.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
