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
  const variantCount = Array.isArray(product.variants) ? product.variants.length : 0
  if (variantCount > 0) {
    return (
      <span
        title="Մնացորդը հաշվարկվում է տարբերակների գումարից — խմբագրեք ապրանքի պատուհանից"
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-semibold text-[#1A2433]"
      >
        <span>{product.stock}</span>
        <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B]">
          {variantCount} տարբ.
        </span>
      </span>
    )
  }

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
        id={`product-stock-inline-${product.dbId}`}
        name="inlineStock"
        type="number"
        min={0}
        step={1}
        autoFocus
        value={editingValue}
        aria-label={`Մնացորդ՝ ${product.name}`}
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
