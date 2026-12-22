import { Trash2 } from 'lucide-react'

interface ProductsBulkActionBarProps {
  selectedCount: number
  total: number
  selectAllMatching: boolean
  bulkUpdating: boolean
  bulkDeleting: boolean
  onSelectAllMatching: () => void
  onBulkToggleActive: (nextActive: boolean) => void
  onOpenBulkDelete: () => void
  onClearSelection: () => void
}

export function ProductsBulkActionBar({
  selectedCount,
  total,
  selectAllMatching,
  bulkUpdating,
  bulkDeleting,
  onSelectAllMatching,
  onBulkToggleActive,
  onOpenBulkDelete,
  onClearSelection,
}: ProductsBulkActionBarProps) {
  if (selectedCount === 0) return null

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#A8EDCC] bg-[#F3FDF8] px-5 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-[#0E9F5A]">
          Ընտրված է {selectAllMatching ? total : selectedCount} ապրանք
        </span>
        {!selectAllMatching && total > selectedCount && (
          <button
            type="button"
            onClick={onSelectAllMatching}
            className="font-bold text-[#0E9F5A] underline decoration-[#10B468]/50 underline-offset-2 hover:text-[#087A43]"
          >
            Ընտրել բոլոր {total}-ը
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={bulkUpdating || bulkDeleting}
          onClick={() => onBulkToggleActive(true)}
          className="rounded-lg bg-[#10B468] px-3 py-1 font-semibold text-white hover:bg-[#0E9F5A] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {bulkUpdating ? 'Թարմացվում է...' : 'Ակտիվացնել'}
        </button>
        <button
          type="button"
          disabled={bulkUpdating || bulkDeleting}
          onClick={() => onBulkToggleActive(false)}
          className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1 font-semibold text-[#374151] hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Դարձնել սևագիր
        </button>
        <button
          type="button"
          disabled={bulkUpdating || bulkDeleting}
          onClick={onOpenBulkDelete}
          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Ջնջել</span>
        </button>
        <button
          type="button"
          onClick={onClearSelection}
          className="rounded-lg px-2 py-1 font-semibold text-[#6B7280] hover:text-[#1A2433]"
        >
          Մաքրել
        </button>
      </div>
    </div>
  )
}
