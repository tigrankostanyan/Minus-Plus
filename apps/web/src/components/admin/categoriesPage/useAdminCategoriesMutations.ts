import { useState, type Dispatch, type SetStateAction } from 'react'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import {
  deleteCategory,
  deleteProduct,
  updateProductStock,
  type AdminCategory,
  type AdminProduct,
} from '~/services/adminApi'

interface UseAdminCategoriesMutationsParams {
  activeCategorySlug?: string
  setCategories: Dispatch<SetStateAction<AdminCategory[]>>
  setScopedProducts: Dispatch<SetStateAction<AdminProduct[]>>
  loadCategories: (withSpinner?: boolean) => Promise<void>
  loadScopedProducts: (withSpinner?: boolean) => Promise<void>
  goRoot: () => void
}

export function useAdminCategoriesMutations({
  activeCategorySlug,
  setCategories,
  setScopedProducts,
  loadCategories,
  loadScopedProducts,
  goRoot,
}: UseAdminCategoriesMutationsParams) {
  const { showToast } = useToastActions()
  const { refreshBadges } = useAdminAuth()

  const [categoryFormOpen, setCategoryFormOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null)
  const [deleteCategoryTarget, setDeleteCategoryTarget] =
    useState<AdminCategory | null>(null)
  const [deletingCategory, setDeletingCategory] = useState(false)

  const [productFormOpen, setProductFormOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null)
  const [deleteProductTarget, setDeleteProductTarget] =
    useState<AdminProduct | null>(null)
  const [deletingProduct, setDeletingProduct] = useState(false)

  const handleConfirmDeleteCategory = async () => {
    if (!deleteCategoryTarget || deletingCategory) return
    setDeletingCategory(true)
    const deletedId = deleteCategoryTarget.dbId
    const deletedSlug = deleteCategoryTarget.slug
    try {
      await deleteCategory(deletedId)
      showToast('Հաջողությամբ ջնջվեց', 'Հաջողությամբ ջնջվեց', 'delete')
      setDeleteCategoryTarget(null)
      setDeletingCategory(false)
      setCategories((prev) => prev.filter((c) => c.dbId !== deletedId))
      if (activeCategorySlug === deletedSlug) {
        goRoot()
      }
      await loadCategories(false)
      void refreshBadges()
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Չհաջողվեց ջնջել կատեգորիան',
        'Սխալ',
      )
    } finally {
      setDeletingCategory(false)
    }
  }

  const handleUpdateStock = async (p: AdminProduct, nextStock: number) => {
    try {
      const updated = await updateProductStock(p.dbId, nextStock)
      setScopedProducts((prev) =>
        prev.map((item) => (item.dbId === p.dbId ? updated : item)),
      )
      showToast(`«${p.name}» մնացորդը թարմացվեց (${nextStock})`)
      void refreshBadges()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Սխալ', 'Սխալ')
      throw err
    }
  }

  const handleConfirmDeleteProduct = async () => {
    if (!deleteProductTarget || deletingProduct) return
    setDeletingProduct(true)
    const deletedId = deleteProductTarget.dbId
    try {
      await deleteProduct(deletedId)
      showToast('Հաջողությամբ ջնջվեց', 'Հաջողությամբ ջնջվեց', 'delete')
      setDeleteProductTarget(null)
      setDeletingProduct(false)
      setScopedProducts((prev) => prev.filter((item) => item.dbId !== deletedId))
      await Promise.all([loadScopedProducts(false), loadCategories(false)])
      void refreshBadges()
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Չհաջողվեց ջնջել ապրանքը',
        'Սխալ',
      )
    } finally {
      setDeletingProduct(false)
    }
  }

  return {
    categoryFormOpen,
    setCategoryFormOpen,
    editingCategory,
    setEditingCategory,
    deleteCategoryTarget,
    setDeleteCategoryTarget,
    deletingCategory,
    productFormOpen,
    setProductFormOpen,
    editingProduct,
    setEditingProduct,
    deleteProductTarget,
    setDeleteProductTarget,
    deletingProduct,
    refreshBadges,
    handleConfirmDeleteCategory,
    handleUpdateStock,
    handleConfirmDeleteProduct,
  }
}
