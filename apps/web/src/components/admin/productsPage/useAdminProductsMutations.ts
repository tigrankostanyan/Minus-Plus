import { useState, type Dispatch, type SetStateAction } from 'react'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import {
  bulkDeleteProducts,
  deleteProduct,
  updateProduct,
  updateProductStock,
  type AdminProduct,
} from '~/services/adminApi'
import { normalizeSearchQuery } from '~/utils/searchValidation'

interface UseAdminProductsMutationsParams {
  setProducts: Dispatch<SetStateAction<AdminProduct[]>>
  setTotal: Dispatch<SetStateAction<number>>
  loadProductsPage: (withSpinner?: boolean) => Promise<void>
  loadCategories: () => Promise<void>
  filters: {
    searchQuery: string
    mainCategoryFilter: string
    effectiveSubcategoryFilter: string
    statusFilter: string
    sectionFilter: string
  }
}

export function useAdminProductsMutations({
  setProducts,
  setTotal,
  loadProductsPage,
  loadCategories,
  filters,
}: UseAdminProductsMutationsParams) {
  const { showToast } = useToastActions()
  const { refreshBadges } = useAdminAuth()

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [selectAllMatching, setSelectAllMatching] = useState(false)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [bulkUpdating, setBulkUpdating] = useState(false)

  const [formOpen, setFormOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null)
  const [deleting, setDeleting] = useState(false)

  const toggleSelectAll = (pageIds: number[], allSelected: boolean) => {
    setSelectAllMatching(false)
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allSelected) {
        pageIds.forEach((id) => next.delete(id))
      } else {
        pageIds.forEach((id) => next.add(id))
      }
      return next
    })
  }

  const toggleSelect = (dbId: number) => {
    setSelectAllMatching(false)
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(dbId)) next.delete(dbId)
      else next.add(dbId)
      return next
    })
  }

  const clearSelection = () => {
    setSelectAllMatching(false)
    setSelectedIds(new Set())
  }

  const handleConfirmBulkDelete = async () => {
    if (bulkDeleting) return
    const ids = Array.from(selectedIds)
    if (!selectAllMatching && ids.length === 0) return
    setBulkDeleting(true)
    try {
      const result = selectAllMatching
        ? await bulkDeleteProducts({
            all: true,
            filters: {
              q: normalizeSearchQuery(filters.searchQuery) || undefined,
              category:
                filters.mainCategoryFilter !== 'all'
                  ? filters.mainCategoryFilter
                  : undefined,
              subcategory:
                filters.effectiveSubcategoryFilter !== 'all'
                  ? filters.effectiveSubcategoryFilter
                  : undefined,
              status: filters.statusFilter !== 'all' ? filters.statusFilter : undefined,
              tab: filters.sectionFilter !== 'all' ? filters.sectionFilter : undefined,
            },
          })
        : await bulkDeleteProducts({ ids })

      setBulkDeleteOpen(false)
      setBulkDeleting(false)
      setSelectAllMatching(false)
      setSelectedIds(new Set())
      if (selectAllMatching) {
        setProducts([])
        setTotal(0)
      } else {
        const deletedSet = new Set(ids)
        setProducts((prev) => prev.filter((item) => !deletedSet.has(item.dbId)))
        setTotal((prev) => Math.max(0, prev - (result.deletedCount || ids.length)))
      }
      showToast('Հաջողությամբ ջնջվեց', 'Հաջողությամբ ջնջվեց', 'delete')
      await Promise.all([loadProductsPage(false), loadCategories()])
      void refreshBadges({ fresh: true })
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Չհաջողվեց ջնջել ապրանքները',
        'Սխալ',
      )
    } finally {
      setBulkDeleting(false)
    }
  }

  const handleBulkToggleActive = async (nextActive: boolean) => {
    if (bulkUpdating) return
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    setBulkUpdating(true)
    const succeededIds: number[] = []
    let failedCount = 0
    try {
      const BATCH_SIZE = 5
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const batch = ids.slice(i, i + BATCH_SIZE)
        const results = await Promise.allSettled(
          batch.map((id) => updateProduct(id, { isActive: nextActive }).then(() => id)),
        )
        for (const r of results) {
          if (r.status === 'fulfilled') succeededIds.push(r.value)
          else failedCount += 1
        }
      }

      if (succeededIds.length > 0) {
        setSelectedIds((prev) => {
          const next = new Set(prev)
          succeededIds.forEach((id) => next.delete(id))
          return next
        })
        await Promise.all([loadProductsPage(false), loadCategories()])
        void refreshBadges({ fresh: true })
      }

      if (failedCount === 0) {
        showToast(
          nextActive
            ? `${succeededIds.length} ապրանք ակտիվացվեց`
            : `${succeededIds.length} ապրանք դարձվեց սևագիր`,
        )
      } else if (succeededIds.length > 0) {
        showToast(
          `${succeededIds.length} ապրանք թարմացվեց, ${failedCount}-ը չհաջողվեց`,
          'Սխալ',
        )
      } else {
        showToast('Գործողությունը ձախողվեց', 'Սխալ')
      }
    } finally {
      setBulkUpdating(false)
    }
  }

  const handleUpdateStock = async (p: AdminProduct, nextStock: number) => {
    try {
      const updated = await updateProductStock(p.dbId, nextStock)
      setProducts((prev) =>
        prev.map((item) => (item.dbId === p.dbId ? updated : item)),
      )
      showToast(`«${p.name}» մնացորդը թարմացվեց (${nextStock})`)
      void refreshBadges()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Սխալ', 'Սխալ')
      throw err
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    const deletedId = deleteTarget.dbId
    try {
      await deleteProduct(deletedId)
      showToast('Հաջողությամբ ջնջվեց', 'Հաջողությամբ ջնջվեց', 'delete')
      setDeleteTarget(null)
      setDeleting(false)
      setProducts((prev) => prev.filter((item) => item.dbId !== deletedId))
      setTotal((prev) => Math.max(0, prev - 1))
      setSelectedIds((prev) => {
        if (!prev.has(deletedId)) return prev
        const next = new Set(prev)
        next.delete(deletedId)
        return next
      })
      await Promise.all([loadProductsPage(false), loadCategories()])
      void refreshBadges()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Չհաջողվեց ջնջել ապրանքը', 'Սխալ')
    } finally {
      setDeleting(false)
    }
  }

  const handleSavedProduct = () => {
    void Promise.all([loadProductsPage(false), loadCategories()])
    void refreshBadges()
  }

  return {
    selectedIds,
    selectAllMatching,
    setSelectAllMatching,
    bulkDeleteOpen,
    setBulkDeleteOpen,
    bulkDeleting,
    bulkUpdating,
    formOpen,
    setFormOpen,
    editingProduct,
    setEditingProduct,
    deleteTarget,
    setDeleteTarget,
    deleting,
    toggleSelectAll,
    toggleSelect,
    clearSelection,
    handleConfirmBulkDelete,
    handleBulkToggleActive,
    handleUpdateStock,
    handleConfirmDelete,
    handleSavedProduct,
  }
}
