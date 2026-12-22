import { ArrowLeft, Package, Pencil, Plus, Search } from 'lucide-react'
import { AdminSelect } from '~/components/admin/AdminFormControls'
import {
  AdminBreadcrumbs,
  StatusPill,
  type BreadcrumbItem,
} from '~/components/admin/AdminUi'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import type { useSearchValidation } from '~/hooks/useSearchValidation'
import { getCategoryImageUrl } from '~/lib/media'
import type { AdminCategory } from '~/services/adminApi'
import { SEARCH_MAX_LENGTH } from '~/utils/searchValidation'
import type { AdminSubcategoryNode } from './categoriesPageUtils'

type SearchValidationState = ReturnType<typeof useSearchValidation>

interface CategoriesPageHeaderProps {
  activeCategory: AdminCategory | null
  activeSubcategory: AdminSubcategoryNode | null
  breadcrumbs: BreadcrumbItem[]
  filteredRootCount: number
  rootSearchQuery: string
  onRootSearchChange: (val: string) => void
  rootSearchValidation: SearchValidationState
  showProductsToolbar: boolean
  productSearchQuery: string
  onProductSearchChange: (val: string) => void
  productSearchValidation: SearchValidationState
  productStatusFilter: string
  onProductStatusChange: (val: string) => void
  scopedTotal: number
  onBack: () => void
  onAddCategory: () => void
  onEditActiveCategory: () => void
  onAddProduct: () => void
}

export function CategoriesPageHeader({
  activeCategory,
  activeSubcategory,
  breadcrumbs,
  filteredRootCount,
  rootSearchQuery,
  onRootSearchChange,
  rootSearchValidation,
  showProductsToolbar,
  productSearchQuery,
  onProductSearchChange,
  productSearchValidation,
  productStatusFilter,
  onProductStatusChange,
  scopedTotal,
  onBack,
  onAddCategory,
  onEditActiveCategory,
  onAddProduct,
}: CategoriesPageHeaderProps) {
  const activeCategoryProductCount = activeCategory?.itemCount ?? 0
  const activeSubcategoryProductCount = activeSubcategory?.itemCount ?? 0
  const activeImg = activeCategory
    ? getCategoryImageUrl(activeCategory.files, 'small') ||
      getCategoryImageUrl(activeCategory.files, 'large')
    : null
  const isActiveCutout = activeImg ? /\.(jpe?g)$/i.test(activeImg) : false

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] bg-[#F8FAFC]/60 px-6 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {activeCategory && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] hover:text-[#0E9F5A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Հետ</span>
            </button>
          )}
          <AdminBreadcrumbs items={breadcrumbs} />
        </div>
      </div>

      {!activeCategory ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-extrabold text-[#1E293B]">
              Կատեգորիաներ
            </h2>
            <span className="rounded-lg bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-bold text-[#475569]">
              {filteredRootCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                id="admin-categories-search"
                name="q"
                type="text"
                maxLength={SEARCH_MAX_LENGTH}
                aria-label="Փնտրել կատեգորիա"
                aria-invalid={Boolean(rootSearchValidation.error)}
                value={rootSearchQuery}
                onBlur={() =>
                  rootSearchValidation.sanitizeBlur(rootSearchQuery, onRootSearchChange)
                }
                onChange={(e) =>
                  rootSearchValidation.sanitizeChange(e.target.value, onRootSearchChange)
                }
                placeholder="Փնտրել կատեգորիա..."
                className={`w-44 rounded-lg border bg-[#F8FAFC] py-2 pr-3 pl-8 text-xs text-[#1E293B] outline-none transition-colors focus:bg-white sm:w-56 ${
                  rootSearchValidation.error
                    ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                    : 'border-[#E2E8F0] focus:border-[#10B468]'
                }`}
              />
              <SearchValidationAlert
                message={rootSearchValidation.error}
                className="w-max max-w-xs"
              />
            </div>

            <button
              type="button"
              onClick={onAddCategory}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)] transition-all hover:brightness-105"
            >
              <Plus className="h-4 w-4" />
              <span>Ավելացնել</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F1F5F9] px-6 py-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]">
              {activeImg ? (
                <img
                  src={activeImg}
                  alt={activeCategory.name}
                  className={`h-full w-full ${
                    isActiveCutout ? 'object-contain p-1 mix-blend-multiply' : 'object-cover'
                  }`}
                />
              ) : (
                <Package className="h-5 w-5 text-[#10B468]" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-[#1E293B]">
                  {activeSubcategory ? activeSubcategory.name : activeCategory.name}
                </h2>
                <StatusPill tone={activeCategory.isActive ? 'emerald' : 'amber'}>
                  {activeCategory.isActive ? 'Ակտիվ' : 'Անջատված'}
                </StatusPill>
              </div>
              <p className="mt-0.5 text-xs text-[#64748B]">
                {activeSubcategory
                  ? `${activeCategory.name} › ${activeSubcategoryProductCount} ապրանք`
                  : `${activeCategory.subcategories.length} ենթակատեգորիա, ${activeCategoryProductCount} ապրանք`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!activeSubcategory && (
              <button
                type="button"
                onClick={onEditActiveCategory}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Խմբագրել կատեգորիան</span>
              </button>
            )}
            <button
              type="button"
              onClick={onAddProduct}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)] transition-all hover:brightness-105"
            >
              <Plus className="h-4 w-4" />
              <span>Ավելացնել ապրանք</span>
            </button>
          </div>
        </div>
      )}

      {showProductsToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E5E7EB] bg-[#FAFAFB] px-6 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                id="admin-category-products-search"
                name="q"
                type="text"
                maxLength={SEARCH_MAX_LENGTH}
                aria-label="Փնտրել այս բաժնում"
                aria-invalid={Boolean(productSearchValidation.error)}
                value={productSearchQuery}
                onBlur={() =>
                  productSearchValidation.sanitizeBlur(
                    productSearchQuery,
                    onProductSearchChange,
                  )
                }
                onChange={(e) => {
                  productSearchValidation.sanitizeChange(
                    e.target.value,
                    onProductSearchChange,
                  )
                }}
                placeholder="Փնտրել այս բաժնում..."
                className={`w-48 rounded-lg border bg-white py-1.5 pr-3 pl-8 text-xs text-[#1E293B] outline-none sm:w-60 ${
                  productSearchValidation.error
                    ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                    : 'border-[#E2E8F0] focus:border-[#10B468]'
                }`}
              />
              <SearchValidationAlert
                message={productSearchValidation.error}
                className="w-max max-w-xs"
              />
            </div>

            <div className="min-w-[180px]">
              <AdminSelect
                size="sm"
                value={productStatusFilter}
                ariaLabel="Ֆիլտրել ըստ կարգավիճակի"
                onChange={onProductStatusChange}
                options={[
                  { value: 'all', label: 'Բոլոր կարգավիճակները' },
                  { value: 'active', label: 'Ակտիվ' },
                  { value: 'draft', label: 'Սևագիր' },
                  { value: 'low-stock', label: 'Քիչ մնացորդ (≤5)' },
                  { value: 'out-of-stock', label: 'Սպառված (0)' },
                ]}
              />
            </div>
          </div>

          <span className="text-xs font-semibold text-[#64748B]">
            Ցուցադրված է {scopedTotal} ապրանք
          </span>
        </div>
      )}
    </>
  )
}
