import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, X } from 'lucide-react'
import { AdminPagination, formatAdminDate } from '~/components/admin/AdminUi'
import { useToastActions } from '~/context/ToastContext'
import {
  getStockReviewItems,
  resolveStockReviewItem,
  type StockReviewItem,
} from '~/services/adminApi'

const PAGE_SIZE = 10

const REASON_LABELS: Record<string, string> = {
  product_missing: 'Ապրանքը ջնջված է',
  invalid_quantity: 'Անվավեր քանակ',
  selected_pack_not_in_current_options: 'Ընտրված փաթեթն այլևս չկա',
  product_changed_after_order_no_history:
    'Ապրանքը փոփոխվել է պատվերից հետո, պատմական տվյալներ չկան',
}

export function StockReviewModal({
  open,
  onClose,
  onChanged,
}: {
  open: boolean
  onClose: () => void
  onChanged?: (remaining: number) => void
}) {
  const { showToast } = useToastActions()
  const [items, setItems] = useState<StockReviewItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [inputs, setInputs] = useState<Record<number, string>>({})
  const [savingId, setSavingId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getStockReviewItems({ page, limit: PAGE_SIZE })
      setItems(res.items)
      setTotal(res.total)
      onChanged?.(res.total)
      if (res.items.length === 0 && res.total > 0 && page > 1) setPage(page - 1)
    } catch {
      showToast('Չհաջողվեց բեռնել ստուգման ցանկը', 'Սխալ')
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, showToast])

  useEffect(() => {
    if (open) void load()
  }, [open, load])

  if (!open || typeof document === 'undefined') return null

  const confirm = async (item: StockReviewItem) => {
    const raw = (inputs[item.id] ?? '').trim()
    const units = Number(raw)
    if (!/^\d+$/.test(raw) || units < 1) {
      showToast('Մուտքագրեք դրական ամբողջ թիվ', 'Սխալ')
      return
    }
    setSavingId(item.id)
    try {
      await resolveStockReviewItem(item.id, units)
      showToast('Քանակը հաստատվեց')
      await load()
    } catch {
      showToast('Չհաջողվեց հաստատել', 'Սխալ')
    } finally {
      setSavingId(null)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-[#F1F5F9] p-5">
          <div>
            <h2 className="text-base font-bold text-[#1E293B]">
              Պահեստային քանակների ձեռքով ստուգում
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Հին պատվերների այս դիրքերի իրական քանակը հնարավոր չէ ավտոմատ հաստատել։
              Մինչև հաստատումը այդ պատվերների չեղարկումը/ջնջումը արգելափակված է։ Ընդհանուր՝ {total}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Փակել" className="rounded-lg p-1.5 hover:bg-[#F1F5F9]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-auto p-5">
          {loading ? (
            <div className="flex min-h-[160px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#10B468]" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm font-semibold text-[#475569]">
              Ստուգման ենթակա դիրքեր չկան
            </p>
          ) : (
            <table className="w-full table-fixed text-left text-xs">
              <thead className="border-b border-[#F1F5F9] bg-[#F8FAFC] text-[#64748B]">
                <tr>
                  <th className="px-3 py-2">Պատվեր</th>
                  <th className="px-3 py-2">Ապրանք / փաթեթ</th>
                  <th className="px-3 py-2">Քանակ</th>
                  <th className="px-3 py-2">Պատճառ</th>
                  <th className="px-3 py-2">Գնահատական</th>
                  <th className="px-3 py-2 text-right">Իրական միավորներ</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id} className="border-b border-[#F1F5F9] align-top">
                    <td className="px-3 py-2">
                      <div className="font-semibold">{it.orderNumber ?? `#${it.orderId}`}</div>
                      <div className="text-[#94A3B8]">
                        {it.orderCreatedAt ? formatAdminDate(it.orderCreatedAt) : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div>{it.productName}</div>
                      <div className="text-[#94A3B8]">
                        {it.selectedPack} · {it.unitPrice} դր.
                      </div>
                    </td>
                    <td className="px-3 py-2">{it.quantity}</td>
                    <td className="px-3 py-2">
                      <span className="inline-block rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold break-words text-amber-800">
                        {REASON_LABELS[it.stockUnitsReviewReason ?? ''] ?? 'Պահանջվում է ստուգում'}
                      </span>
                    </td>
                    <td className="px-3 py-2">{it.stockUnitsEstimate ?? '—'}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap justify-end gap-2">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          aria-label="Իրական միավորներ"
                          value={inputs[it.id] ?? ''}
                          onChange={(e) => setInputs((p) => ({ ...p, [it.id]: e.target.value }))}
                          placeholder={it.stockUnitsEstimate ? String(it.stockUnitsEstimate) : ''}
                          className="w-20 rounded-lg border border-[#E2E8F0] px-2 py-1.5 outline-none focus:border-[#10B468]"
                        />
                        <button
                          type="button"
                          disabled={savingId === it.id}
                          onClick={() => void confirm(it)}
                          className="rounded-lg bg-[#10B468] px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                        >
                          {savingId === it.id ? '...' : 'Հաստատել'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="border-t border-[#F1F5F9] p-3">
          <AdminPagination page={page} totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))} onPageChange={setPage} />
        </div>
      </div>
    </div>,
    document.body,
  )
}
