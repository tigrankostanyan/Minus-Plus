import { ChevronRight, FolderOpen, Package } from 'lucide-react'
import { AdminProductsTable } from '~/components/admin/AdminProductsTable'
import { getSubcategoryImageUrl } from '~/lib/media'
import type { AdminCategory, AdminProduct } from '~/services/adminApi'
import {
  CATEGORY_PAGE_SIZE,
  type AdminSubcategoryNode,
} from './categoriesPageUtils'

interface CategoryDrilldownViewProps {
  activeCategory: AdminCategory
  activeSubcategory: AdminSubcategoryNode | null
  activeSubChildren: NonNullable<AdminSubcategoryNode['subcategories']>
  hasSubcategories: boolean
  categories: AdminCategory[]
  scopedProducts: AdminProduct[]
  scopedTotal: number
  productsLoading: boolean
  productPage: number
  onPageChange: (page: number) => void
  onSelectSubcategory: (categorySlug: string, subcategorySlug: string) => void
  onEditProduct: (product: AdminProduct) => void
  onDeleteProduct: (product: AdminProduct) => void
  onUpdateStock: (product: AdminProduct, nextStock: number) => Promise<void>
  hasActiveProductFilters: boolean
  onResetProductFilters: () => void
}

export function CategoryDrilldownView({
  activeCategory,
  activeSubcategory,
  activeSubChildren,
  hasSubcategories,
  categories,
  scopedProducts,
  scopedTotal,
  productsLoading,
  productPage,
  onPageChange,
  onSelectSubcategory,
  onEditProduct,
  onDeleteProduct,
  onUpdateStock,
  hasActiveProductFilters,
  onResetProductFilters,
}: CategoryDrilldownViewProps) {
  if (hasSubcategories && !activeSubcategory) {
    return (
      <div className="space-y-6 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {activeCategory.subcategories.map((sub) => {
            const subImg =
              getSubcategoryImageUrl(sub.files, 'small') ||
              getSubcategoryImageUrl(sub.files, 'large')
            return (
              <button
                key={sub.slug}
                type="button"
                onClick={() => onSelectSubcategory(activeCategory.slug, sub.slug)}
                className="group flex items-center justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#A8EDCC] hover:shadow-[0_10px_24px_-10px_rgba(16,185,129,0.2)]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  {subImg ? (
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#F1F5F9] bg-[#F8FAFC]">
                      <img
                        src={subImg}
                        alt={sub.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#E6FCF1] text-[#10B468]">
                      <FolderOpen className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#1A2433] transition-colors group-hover:text-[#0E9F5A]">
                      {sub.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">/{sub.slug}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-bold text-[#334155]">
                    <Package className="h-3 w-3 text-[#10B468]" />
                    {sub.itemCount} ապրանք
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0E9F5A]" />
                </div>
              </button>
            )
          })}
        </div>

        {scopedTotal > 0 && (
          <div className="overflow-hidden rounded-xl border border-[#E5E7EB]">
            <div className="border-b border-[#F1F5F9] bg-[#F8FAFC] px-5 py-3">
              <h3 className="text-xs font-bold text-[#334155]">
                Անմիջականորեն կատեգորիային պատկանող ապրանքներ ({scopedTotal})
              </h3>
            </div>
            <AdminProductsTable
              products={scopedProducts}
              categories={categories}
              loading={productsLoading}
              page={productPage}
              pageSize={CATEGORY_PAGE_SIZE}
              serverPaginated
              totalItems={scopedTotal}
              onPageChange={onPageChange}
              onEdit={onEditProduct}
              onDelete={onDeleteProduct}
              onUpdateStock={onUpdateStock}
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {activeSubChildren.length > 0 && (
        <div className="grid grid-cols-1 gap-3 px-6 pt-6 sm:grid-cols-2 xl:grid-cols-3">
          {activeSubChildren.map((child) => (
            <button
              key={child.slug}
              type="button"
              onClick={() => onSelectSubcategory(activeCategory.slug, child.slug)}
              className="group flex items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-[#A8EDCC] hover:shadow-[0_10px_24px_-10px_rgba(16,185,129,0.2)]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#1A2433] group-hover:text-[#0E9F5A]">
                  {child.name}
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">/{child.slug}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-bold text-[#334155]">
                  <Package className="h-3 w-3 text-[#10B468]" />
                  {child.itemCount}
                </span>
                <ChevronRight className="h-4 w-4 text-[#94A3B8] group-hover:text-[#0E9F5A]" />
              </div>
            </button>
          ))}
        </div>
      )}
      <AdminProductsTable
        products={scopedProducts}
        categories={categories}
        loading={productsLoading}
        page={productPage}
        pageSize={CATEGORY_PAGE_SIZE}
        serverPaginated
        totalItems={scopedTotal}
        onPageChange={onPageChange}
        onEdit={onEditProduct}
        onDelete={onDeleteProduct}
        onUpdateStock={onUpdateStock}
        emptyTitle="Այս բաժնում ապրանքներ դեռ չկան"
        emptyDescription="Կարող եք ավելացնել նոր ապրանք անմիջապես այստեղից"
        onEmptyReset={hasActiveProductFilters ? onResetProductFilters : undefined}
        emptyResetLabel="Մաքրել ֆիլտրերը"
      />
    </div>
  )
}
