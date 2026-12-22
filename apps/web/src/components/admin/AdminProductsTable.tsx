import { useEffect, useRef, useState } from 'react'
import { stockFieldError, STOCK_INTEGER_MESSAGE } from '~/utils/numberField'
import { Check, ChevronRight, Loader2, Pencil, Trash2, X } from 'lucide-react'
import { AdminCheckbox } from '~/components/admin/AdminFormControls'
import {
  AdminPagination,
  StatusPill,
  type PillTone,
} from '~/components/admin/AdminUi'
import { getProductImageUrl } from '~/lib/media'
import type { AdminCategory, AdminProduct } from '~/services/adminApi'
import { getCategoryPathParts } from '~/utils/categoryTree'
import { formatDram } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

export function getProductStatus(p: AdminProduct): { label: string; tone: PillTone } {
  if (!p.isActive) return { label: 'Սևագիր', tone: 'amber' }
  if (p.stock <= 0) return { label: 'Սպառված', tone: 'rose' }
  if (p.stock <= 5) return { label: 'Քիչ մնացորդ', tone: 'sky' }
  return { label: 'Ակտիվ', tone: 'emerald' }
}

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
            {paginatedProducts.map((p) => {
              const thumb = optimizeImageUrl(
                getProductImageUrl(p.files, 'large') || p.image || '',
                IMAGE_WIDTHS.thumb,
              )
              const status = getProductStatus(p)
              const isEditingStock = editingStockId === p.dbId
              const { mainLabel, subLabel } = getCategoryPathParts(p, categories)

              return (
                <tr
                  key={p.dbId}
                  style={
                    infiniteScroll
                      ? { contentVisibility: 'auto', containIntrinsicSize: '68px' }
                      : undefined
                  }
                  className="transition-colors hover:bg-[#FAFAFB]"
                >
                  {selectable && (
                    <td className="px-4 py-3">
                      <AdminCheckbox
                        checked={Boolean(selectedIds?.has(p.dbId))}
                        onChange={() => onToggleSelect?.(p.dbId)}
                        ariaLabel={`Ընտրել ${p.name}`}
                      />
                    </td>
                  )}
                  <td className="px-3 py-3 pl-5">
                    <div className="flex items-center gap-3">
                      <img
                        src={thumb}
                        alt={p.name}
                        width={40}
                        height={40}
                        loading="lazy"
                        decoding="async"
                        className="h-10 w-10 shrink-0 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] object-cover"
                      />
                      <div className="min-w-0">
                        <p className="max-w-[260px] truncate font-semibold text-[#1A2433]">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-[#6B7280]">
                          {p.unit}
                        </p>
                        {(p.isPopular || p.isFeatured || p.isTopSelling || p.isDealOfTheDay) && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {p.isPopular && (
                              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                Պահանջված
                              </span>
                            )}
                            {p.isFeatured && (
                              <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                                Ընտրված
                              </span>
                            )}
                            {p.isTopSelling && (
                              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                                Ամենավաճառվող
                              </span>
                            )}
                            {p.isDealOfTheDay && (
                              <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                Օրվա առաջարկ
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    {subLabel ? (
                      <span
                        title={`${mainLabel} › ${subLabel}`}
                        className="inline-flex flex-wrap items-center gap-1 text-[#64748B]"
                      >
                        <span>{mainLabel}</span>
                        <ChevronRight className="h-3 w-3 shrink-0 text-[#94A3B8]" />
                        <span className="font-semibold text-[#1E293B]">{subLabel}</span>
                      </span>
                    ) : (
                      <span className="font-medium text-[#1E293B]">{mainLabel}</span>
                    )}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span className="font-bold text-[#1A2433]">
                      {formatDram(p.price)}
                    </span>
                    {p.oldPrice && p.oldPrice > p.price && (
                      <span className="ml-1.5 text-[11px] text-[#9CA3AF] line-through">
                        {formatDram(p.oldPrice)}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    {isEditingStock ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          autoFocus
                          value={editingStockValue}
                          aria-invalid={Boolean(stockEditError)}
                          onChange={(e) => {
                            setEditingStockValue(e.target.value)
                            setStockEditError(null)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleSaveStock(p)
                            if (e.key === 'Escape') setEditingStockId(null)
                          }}
                          className="w-16 rounded-lg border border-[#10B468] px-2 py-1 text-xs font-semibold outline-none"
                        />
                        <button
                          type="button"
                          disabled={savingStockId === p.dbId}
                          onClick={() => void handleSaveStock(p)}
                          className="rounded-lg bg-[#E6FCF1] p-1 text-[#0E9F5A]"
                          aria-label="Պահպանել մնացորդը"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        {stockEditError && (
                          <span role="alert" className="text-[10px] font-semibold text-rose-600">
                            {stockEditError}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingStockId(null)}
                          className="rounded-lg p-1 text-[#9CA3AF] hover:text-[#374151]"
                          aria-label="Չեղարկել"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStockId(p.dbId)
                          setEditingStockValue(String(p.stock))
                          setStockEditError(null)
                        }}
                        title="Սեղմեք՝ մնացորդը արագ փոխելու համար"
                        className="rounded-lg px-2 py-1 font-semibold text-[#1A2433] transition-colors hover:bg-[#F3F4F6]"
                      >
                        {p.stock}
                      </button>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <StatusPill tone={status.tone}>{status.label}</StatusPill>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit(p)}
                        className="inline-flex items-center gap-1 font-semibold text-[#0E9F5A] hover:underline"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Խմբագրել</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(p)}
                        className="inline-flex items-center gap-1 rounded-lg p-1.5 text-[#9CA3AF] transition-colors hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Ջնջել ապրանքը"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {infiniteScroll ? (
        <div className="border-t border-[#F1F5F9] px-6 py-3.5">
          {hasMore && <div ref={sentinelRef} aria-hidden="true" className="h-1 w-full" />}
          <div className="flex items-center justify-between gap-3 text-xs text-[#64748B]">
            <span>
              Ցուցադրված է <strong className="text-[#1A2433]">{products.length}</strong> /{' '}
              {resolvedTotal} ապրանք
            </span>
            {loadingMore ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0E9F5A]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Բեռնվում է...</span>
              </span>
            ) : hasMore && onLoadMore ? (
              <button
                type="button"
                onClick={onLoadMore}
                className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1 font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
              >
                Բեռնել ավելին
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        onPageChange && (
          <AdminPagination
            page={safePage}
            totalPages={totalPages}
            onPageChange={onPageChange}
          />
        )
      )}
    </>
  )
}
