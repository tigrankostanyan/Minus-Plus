import { createFileRoute } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { ConfirmDialog } from '~/components/admin/AdminUi'
import { CategoryFormModal } from '~/components/admin/CategoryFormModal'
import { ProductFormModal } from '~/components/admin/ProductFormModal'
import { CategoriesPageHeader } from '~/components/admin/categoriesPage/CategoriesPageHeader'
import { CategoryCardsGrid } from '~/components/admin/categoriesPage/CategoryCardsGrid'
import { CategoryDrilldownView } from '~/components/admin/categoriesPage/CategoryDrilldownView'
import { useAdminCategoriesPage } from '~/components/admin/categoriesPage/useAdminCategoriesPage'

interface AdminCategoriesSearch {
  category?: string
  subcategory?: string
}

export const Route = createFileRoute('/admin/categories')({
  validateSearch: (search: Record<string, unknown>): AdminCategoriesSearch => ({
    category:
      typeof search.category === 'string' && search.category.trim()
        ? search.category.trim()
        : undefined,
    subcategory:
      typeof search.subcategory === 'string' && search.subcategory.trim()
        ? search.subcategory.trim()
        : undefined,
  }),
  component: AdminCategoriesPage,
})

function AdminCategoriesPage() {
  const { category: activeCatSlug, subcategory: activeSubSlug } = Route.useSearch()
  const page = useAdminCategoriesPage({ activeCatSlug, activeSubSlug })

  const showProductsToolbar =
    Boolean(page.activeCategory) &&
    (Boolean(page.activeSubcategory) || !page.hasSubcategories)

  const handleBack = () => {
    if (!page.activeCategory) return
    if (page.activeSubMatch?.parentSub) {
      page.goSubcategory(page.activeCategory.slug, page.activeSubMatch.parentSub.slug)
    } else if (page.activeSubcategory) {
      page.goCategory(page.activeCategory.slug)
    } else {
      page.goRoot()
    }
  }

  return (
    <AdminPageReveal loading={page.loading} label="Բեռնվում են կատեգորիաները...">
      <div className="space-y-5">
        <div className="rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
          <CategoriesPageHeader
            activeCategory={page.activeCategory}
            activeSubcategory={page.activeSubcategory}
            breadcrumbs={page.breadcrumbs}
            filteredRootCount={page.filteredRootCategories.length}
            rootSearchQuery={page.rootSearchQuery}
            onRootSearchChange={page.setRootSearchQuery}
            rootSearchValidation={page.rootSearchValidation}
            showProductsToolbar={showProductsToolbar}
            productSearchQuery={page.productSearchQuery}
            onProductSearchChange={(val) => {
              page.setProductSearchQuery(val)
              page.setProductPage(1)
            }}
            productSearchValidation={page.productSearchValidation}
            productStatusFilter={page.productStatusFilter}
            onProductStatusChange={(val) => {
              page.setProductStatusFilter(val)
              page.setProductPage(1)
            }}
            scopedTotal={page.scopedTotal}
            onBack={handleBack}
            onAddCategory={() => {
              page.setEditingCategory(null)
              page.setCategoryFormOpen(true)
            }}
            onEditActiveCategory={() => {
              page.setEditingCategory(page.activeCategory)
              page.setCategoryFormOpen(true)
            }}
            onAddProduct={() => {
              page.setEditingProduct(null)
              page.setProductFormOpen(true)
            }}
          />

          {page.loading ? (
            <div className="flex min-h-[280px] items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#10B468]" />
            </div>
          ) : !page.activeCategory ? (
            <CategoryCardsGrid
              categories={page.filteredRootCategories}
              onSelectCategory={page.goCategory}
              onEditCategory={(cat) => {
                page.setEditingCategory(cat)
                page.setCategoryFormOpen(true)
              }}
              onDeleteCategory={(cat) => page.setDeleteCategoryTarget(cat)}
            />
          ) : (
            <CategoryDrilldownView
              activeCategory={page.activeCategory}
              activeSubcategory={page.activeSubcategory}
              activeSubChildren={page.activeSubChildren}
              hasSubcategories={page.hasSubcategories}
              categories={page.categories}
              scopedProducts={page.scopedProducts}
              scopedTotal={page.scopedTotal}
              productsLoading={page.productsLoading}
              productPage={page.productPage}
              onPageChange={page.setProductPage}
              onSelectSubcategory={page.goSubcategory}
              onEditProduct={(p) => {
                page.setEditingProduct(p)
                page.setProductFormOpen(true)
              }}
              onDeleteProduct={(p) => page.setDeleteProductTarget(p)}
              onUpdateStock={page.handleUpdateStock}
              hasActiveProductFilters={Boolean(
                page.productSearchQuery || page.productStatusFilter !== 'all',
              )}
              onResetProductFilters={page.resetProductFilters}
            />
          )}
        </div>

        <CategoryFormModal
          open={page.categoryFormOpen}
          onClose={() => page.setCategoryFormOpen(false)}
          category={page.editingCategory}
          onSaved={(saved) => {
            if (
              page.editingCategory &&
              page.activeCategory?.dbId === page.editingCategory.dbId &&
              saved.slug !== page.activeCategory.slug
            ) {
              page.goCategory(saved.slug)
            }
            void page.loadCategories(false)
          }}
        />

        <ProductFormModal
          open={page.productFormOpen}
          onClose={() => page.setProductFormOpen(false)}
          product={page.editingProduct}
          categories={page.categories}
          defaultCategorySlug={page.activeCategory?.slug}
          defaultSubcategorySlug={page.activeSubcategory?.slug}
          onSaved={() => {
            void Promise.all([page.loadScopedProducts(false), page.loadCategories(false)])
            void page.refreshBadges()
          }}
        />

        <ConfirmDialog
          open={Boolean(page.deleteCategoryTarget)}
          onClose={() => page.setDeleteCategoryTarget(null)}
          onConfirm={() => void page.handleConfirmDeleteCategory()}
          title="Ջնջել կատեգորիան"
          description={`Վստա՞հ եք, որ ցանկանում եք ջնջել «${page.deleteCategoryTarget?.name ?? ''}» կատեգորիան։ Եթե այնտեղ կան ապրանքներ, նախ պետք է տեղափոխել կամ ջնջել դրանք։`}
          loading={page.deletingCategory}
        />

        <ConfirmDialog
          open={Boolean(page.deleteProductTarget)}
          onClose={() => page.setDeleteProductTarget(null)}
          onConfirm={() => void page.handleConfirmDeleteProduct()}
          title="Ջնջել ապրանքը"
          description={`Վստա՞հ եք, որ ցանկանում եք ջնջել «${page.deleteProductTarget?.name ?? ''}» ապրանքը։ Այս գործողությունը չի կարող հետ շրջվել։`}
          loading={page.deletingProduct}
        />
      </div>
    </AdminPageReveal>
  )
}
