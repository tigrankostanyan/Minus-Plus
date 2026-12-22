import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { AdminCheckbox } from '~/components/admin/AdminFormControls'
import type { AdminCategory, AdminProduct } from '~/services/adminApi'
import { STOCK_INTEGER_MESSAGE, stockFieldError } from '~/utils/numberField'
import { AdminProductRow } from './productsTable/AdminProductRow'
import { AdminProductsFooter } from './productsTable/AdminProductsFooter'

export { getProductStatus } from './productsTable/AdminProductRow'

interface AdminProductsTableProps {
  products: AdminProduct[]
  categories: AdminCategory[]
  loading?: boolean
  page?: number
  pageSize?: number
  serverPaginated?: boolean
  infiniteScroll?: boolean
  hasMore?: boolean
  loadingMore?: boolean
  onLoadMore?: () => void
  totalItems?: number
  onPageChange?: (page: number) => void
  onEdit: (product: AdminProduct) => void
  onDelete: (product: AdminProduct) => void
  onUpdateStock: (product: AdminProduct, nextStock: number) => Promise<void>
  selectable?: boolean
  selectedIds?: Set<number>
  onToggleSelect?: (dbId: number) => void
  onToggleSelectAll?: (pageIds: number[], allSelected: boolean) => void
  emptyTitle?: string
  emptyDescription?: string
  onEmptyReset?: () => void
  emptyResetLabel?: string
}

export function AdminProductsTable({
  products,
  categories,
  loading = false,
  page = 1,
  pageSize = 10,
  serverPaginated = false,
  infiniteScroll = false,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  totalItems,
  onPageChange,
  onEdit,
  onDelete,
  onUpdateStock,
  selectable = false,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  emptyTitle = 'Ապրանքներ չեն գտնվել',
  emptyDescription = 'Փոխեք որոնման պարամետրերը կամ ավելացրեք նոր ապրանք',
  onEmptyReset,
  emptyResetLabel = 'Տեսնել բոլորը',
}: AdminProductsTableProps) {
  const [editingStockId, setEditingStockId] = useState<number | null>(null)
  const [editingStockValue, setEditingStockValue] = useState('')
  const [stockEditError, setStockEditError] = useState<string | null>(null)
  const [savingStockId, setSavingStockId] = useState<number | null>(null)
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!infiniteScroll || !hasMore || loadingMore || !onLoadMore) return
    const el = sentinelRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMore()
        }
      },
      { rootMargin: '320px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [infiniteScroll, hasMore, loadingMore, onLoadMore])

  const resolvedTotal =
    serverPaginated || infiniteScroll ? (totalItems ?? products.length) : products.length
  const totalPages = Math.max(1, Math.ceil(resolvedTotal / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const paginatedProducts =
    serverPaginated || infiniteScroll
      ? products
      : products.slice((safePage - 1) * pageSize, safePage * pageSize)

  const pageIds = paginatedProducts.map((p) => p.dbId)
  const allOnPageSelected =
    selectable &&
    Boolean(selectedIds) &&
    paginatedProducts.length > 0 &&
    paginatedProducts.every((p) => selectedIds?.has(p.dbId))

  const handleSaveStock = async (p: AdminProduct) => {
    if (savingStockId === p.dbId) return
    if (stockFieldError(editingStockValue) || editingStockValue.trim() === '') {
      setStockEditError(STOCK_INTEGER_MESSAGE)
      return
    }
    setStockEditError(null)
    const nextStock = Number(editingStockValue)
    setSavingStockId(p.dbId)
    try {
      await onUpdateStock(p, nextStock)
      setEditingStockId((prev) => (prev === p.dbId ? null : prev))
    } catch {
      // Toast already handled by onUpdateStock caller
    } finally {
      setSavingStockId((prev) => (prev === p.dbId ? null : prev))
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[280px] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#10B468]" />
      </div>
    )
  }

  if (paginatedProducts.length === 0) {
    return (
      <div className="p-12 text-center">
        <p className="text-sm font-semibold text-[#4B5563]">{emptyTitle}</p>
        <p className="mt-1 text-xs text-[#6B7280]">{emptyDescription}</p>
        {onEmptyReset && (
          <button
            type="button"
            onClick={onEmptyReset}
            className="mt-4 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
          >
            {emptyResetLabel}
          </button>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-[#F1F5F9] bg-[#F8FAFC] text-[#64748B]">
            <tr>
              {selectable && (
                <th className="w-10 px-4 py-3">
                  <AdminCheckbox
                    checked={allOnPageSelected}
                    onChange={() => onToggleSelectAll?.(pageIds, allOnPageSelected)}
                    ariaLabel="Ընտրել բոլորը"
                  />
                </th>
              )}
              <th className="px-3 py-3 pl-5 font-semibold">Ապրանքի անվանում</th>
              <th className="px-3 py-3 font-semibold">Կատեգորիա</th>
              <th className="px-3 py-3 font-semibold">Գին</th>
              <th className="px-3 py-3 font-semibold">Մնացորդ</th>
              <th className="px-3 py-3 font-semibold">Կարգավիճակ</th>
              <th className="px-4 py-3 text-right font-semibold">Գործողություն</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {paginatedProducts.map((p) => (
              <AdminProductRow
                key={p.dbId}
                product={p}
                categories={categories}
                infiniteScroll={infiniteScroll}
                selectable={selectable}
                selected={Boolean(selectedIds?.has(p.dbId))}
                isEditingStock={editingStockId === p.dbId}
                editingStockValue={editingStockValue}
                stockEditError={stockEditError}
                isSavingStock={savingStockId === p.dbId}
                onToggleSelect={onToggleSelect}
                onStartEditStock={() => {
                  setEditingStockId(p.dbId)
                  setEditingStockValue(String(p.stock))
                  setStockEditError(null)
                }}
                onChangeStockValue={(value) => {
                  setEditingStockValue(value)
                  setStockEditError(null)
                }}
                onSaveStock={() => void handleSaveStock(p)}
                onCancelEditStock={() => setEditingStockId(null)}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </tbody>
        </table>
      </div>

      <AdminProductsFooter
        infiniteScroll={infiniteScroll}
        hasMore={hasMore}
        loadingMore={loadingMore}
        onLoadMore={onLoadMore}
        sentinelRef={sentinelRef}
        loadedCount={products.length}
        resolvedTotal={resolvedTotal}
        safePage={safePage}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </>
  )
}
