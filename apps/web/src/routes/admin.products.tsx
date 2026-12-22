import { createFileRoute } from '@tanstack/react-router'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { AdminProductsTable } from '~/components/admin/AdminProductsTable'
import { ConfirmDialog } from '~/components/admin/AdminUi'
import { ProductFormModal } from '~/components/admin/ProductFormModal'
import { ProductsBulkActionBar } from '~/components/admin/productsPage/ProductsBulkActionBar'
import { ProductsFilterBar } from '~/components/admin/productsPage/ProductsFilterBar'
import { ProductsPageHeader } from '~/components/admin/productsPage/ProductsPageHeader'
import {
  useAdminProductsData,
  type AdminProductsSearch,
} from '~/components/admin/productsPage/useAdminProductsData'
import { useAdminProductsMutations } from '~/components/admin/productsPage/useAdminProductsMutations'
import { normalizeSearchQuery } from '~/utils/searchValidation'

export const Route = createFileRoute('/admin/products')({
  validateSearch: (search: Record<string, unknown>): AdminProductsSearch => {
    return {
      q: typeof search.q === 'string' ? normalizeSearchQuery(search.q) || undefined : undefined,
      category:
        typeof search.category === 'string' && search.category.trim()
          ? search.category.trim()
          : undefined,
      subcategory:
        typeof search.subcategory === 'string' && search.subcategory.trim()
          ? search.subcategory.trim()
          : undefined,
      status:
        typeof search.status === 'string' && search.status.trim()
          ? search.status.trim()
          : undefined,
      tab:
        typeof search.tab === 'string' && search.tab.trim()
          ? search.tab.trim()
          : undefined,
    }
  },
  component: AdminProductsPage,
})

function AdminProductsPage() {
  const searchParams = Route.useSearch()
  const data = useAdminProductsData(searchParams)
  const mutations = useAdminProductsMutations({
    setProducts: data.setProducts,
    setTotal: data.setTotal,
    loadProductsPage: data.loadProductsPage,
    loadCategories: data.loadCategories,
    filters: {
      searchQuery: data.searchQuery,
      mainCategoryFilter: data.mainCategoryFilter,
      effectiveSubcategoryFilter: data.effectiveSubcategoryFilter,
      statusFilter: data.statusFilter,
      sectionFilter: data.sectionFilter,
    },
  })

  return (
    <AdminPageReveal loading={data.loading} label="Բեռնվում են ապրանքները...">
      <div className="space-y-5">
        <div className="rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
          <ProductsPageHeader
            total={data.total}
            searchQuery={data.searchQuery}
            searchError={data.searchError}
            onSearchChange={data.setSearchQuery}
            onSearchSanitizeChange={data.sanitizeProductSearchChange}
            onSearchSanitizeBlur={data.sanitizeProductSearchBlur}
            onAddProduct={() => {
              mutations.setEditingProduct(null)
              mutations.setFormOpen(true)
            }}
          />

          <ProductsFilterBar
            categories={data.categories}
            totalCatalogCount={data.totalCatalogCount}
            total={data.total}
            mainCategoryFilter={data.mainCategoryFilter}
            onMainCategoryChange={data.handleMainCategoryChange}
            availableSubcategories={data.availableSubcategories}
            subcategorySelectDisabled={data.subcategorySelectDisabled}
            effectiveSubcategoryFilter={data.effectiveSubcategoryFilter}
            mainCategoryCount={data.mainCategoryCount}
            onSubcategoryChange={data.handleSubcategoryChange}
            statusFilter={data.statusFilter}
            onStatusChange={data.handleStatusChange}
            sectionFilter={data.sectionFilter}
            onSectionChange={data.handleSectionChange}
            hasActiveFilters={data.hasActiveFilters}
            onResetFilters={data.resetFilters}
          />

          <ProductsBulkActionBar
            selectedCount={mutations.selectedIds.size}
            total={data.total}
            selectAllMatching={mutations.selectAllMatching}
            bulkUpdating={mutations.bulkUpdating}
            bulkDeleting={mutations.bulkDeleting}
            onSelectAllMatching={() => mutations.setSelectAllMatching(true)}
            onBulkToggleActive={(nextActive) =>
              void mutations.handleBulkToggleActive(nextActive)
            }
            onOpenBulkDelete={() => mutations.setBulkDeleteOpen(true)}
            onClearSelection={mutations.clearSelection}
          />

          <AdminProductsTable
            products={data.products}
            categories={data.categories}
            loading={data.loading}
            infiniteScroll
            hasMore={data.hasMore}
            loadingMore={data.loadingMore}
            onLoadMore={() => void data.loadMoreProducts()}
            totalItems={data.total}
            selectable
            selectedIds={mutations.selectedIds}
            onToggleSelect={mutations.toggleSelect}
            onToggleSelectAll={mutations.toggleSelectAll}
            onEdit={(p) => {
              mutations.setEditingProduct(p)
              mutations.setFormOpen(true)
            }}
            onDelete={(p) => mutations.setDeleteTarget(p)}
            onUpdateStock={mutations.handleUpdateStock}
            onEmptyReset={data.hasActiveFilters ? data.resetFilters : undefined}
            emptyResetLabel="Մաքրել ֆիլտրերը"
          />
        </div>

        <ProductFormModal
          open={mutations.formOpen}
          onClose={() => mutations.setFormOpen(false)}
          product={mutations.editingProduct}
          categories={data.categories}
          defaultCategorySlug={
            data.mainCategoryFilter !== 'all' ? data.mainCategoryFilter : undefined
          }
          defaultSubcategorySlug={
            data.effectiveSubcategoryFilter !== 'all'
              ? data.effectiveSubcategoryFilter
              : undefined
          }
          onSaved={mutations.handleSavedProduct}
        />

        <ConfirmDialog
          open={Boolean(mutations.deleteTarget)}
          onClose={() => mutations.setDeleteTarget(null)}
          onConfirm={() => void mutations.handleConfirmDelete()}
          title="Ջնջել ապրանքը"
          description={`Վստա՞հ եք, որ ցանկանում եք ջնջել «${mutations.deleteTarget?.name ?? ''}» ապրանքը։ Այս գործողությունը չի կարող հետ շրջվել։`}
          loading={mutations.deleting}
        />

        <ConfirmDialog
          open={mutations.bulkDeleteOpen}
          onClose={() => mutations.setBulkDeleteOpen(false)}
          onConfirm={() => void mutations.handleConfirmBulkDelete()}
          title="Ջնջել ընտրված ապրանքները"
          description={`Վստա՞հ եք, որ ցանկանում եք ջնջել ${mutations.selectAllMatching ? data.total : mutations.selectedIds.size} ապրանք։ Այս գործողությունը չի կարող հետ շրջվել։`}
          confirmLabel={`Ջնջել (${mutations.selectAllMatching ? data.total : mutations.selectedIds.size})`}
          loading={mutations.bulkDeleting}
        />
      </div>
    </AdminPageReveal>
  )
}
