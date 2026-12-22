import { Check, X } from 'lucide-react'
import type { AdminProduct } from '~/services/adminApi'

interface ProductStockCellProps {
  product: AdminProduct
  isEditing: boolean
  editingValue: string
  editError: string | null
  isSaving: boolean
  onStartEdit: () => void
  onChangeValue: (value: string) => void
  onSave: () => void
  onCancel: () => void
}

export function ProductStockCell({
  product,
  isEditing,
  editingValue,
  editError,
  isSaving,
  onStartEdit,
  onChangeValue,
  onSave,
  onCancel,
}: ProductStockCellProps) {
  if (!isEditing) {
    return (
      <button
        type="button"
        onClick={onStartEdit}
        title="Սեղմեք՝ մնացորդը արագ փոխելու համար"
        className="rounded-lg px-2 py-1 font-semibold text-[#1A2433] transition-colors hover:bg-[#F3F4F6]"
      >
        {product.stock}
      </button>
    )
  }

  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        min={0}
        step={1}
        autoFocus
        value={editingValue}
        aria-invalid={Boolean(editError)}
        onChange={(e) => onChangeValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSave()
          if (e.key === 'Escape') onCancel()
        }}
        className="w-16 rounded-lg border border-[#10B468] px-2 py-1 text-xs font-semibold outline-none"
      />
      <button
        type="button"
        disabled={isSaving}
        onClick={onSave}
        className="rounded-lg bg-[#E6FCF1] p-1 text-[#0E9F5A]"
        aria-label="Պահպանել մնացորդը"
      >
        <Check className="h-3.5 w-3.5" />
      </button>
      {editError && (
        <span role="alert" className="text-[10px] font-semibold text-rose-600">
          {editError}
        </span>
      )}
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg p-1 text-[#9CA3AF] hover:text-[#374151]"
        aria-label="Չեղարկել"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
