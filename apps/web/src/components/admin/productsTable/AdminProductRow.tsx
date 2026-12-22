import { ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { AdminCheckbox } from '~/components/admin/AdminFormControls'
import { StatusPill, type PillTone } from '~/components/admin/AdminUi'
import { getProductImageUrl } from '~/lib/media'
import type { AdminCategory, AdminProduct } from '~/services/adminApi'
import { getCategoryPathParts } from '~/utils/categoryTree'
import { formatDram } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { ProductStockCell } from './ProductStockCell'

export function getProductStatus(p: AdminProduct): { label: string; tone: PillTone } {
  if (!p.isActive) return { label: 'Սևագիր', tone: 'amber' }
  if (p.stock <= 0) return { label: 'Սպառված', tone: 'rose' }
  if (p.stock <= 5) return { label: 'Քիչ մնացորդ', tone: 'sky' }
  return { label: 'Ակտիվ', tone: 'emerald' }
}

interface AdminProductRowProps {
  product: AdminProduct
  categories: AdminCategory[]
  infiniteScroll: boolean
  selectable: boolean
  selected: boolean
  isEditingStock: boolean
  editingStockValue: string
  stockEditError: string | null
  isSavingStock: boolean
  onToggleSelect?: (dbId: number) => void
  onStartEditStock: () => void
  onChangeStockValue: (value: string) => void
  onSaveStock: () => void
  onCancelEditStock: () => void
  onEdit: (product: AdminProduct) => void
  onDelete: (product: AdminProduct) => void
}

export function AdminProductRow({
  product: p,
  categories,
  infiniteScroll,
  selectable,
  selected,
  isEditingStock,
  editingStockValue,
  stockEditError,
  isSavingStock,
  onToggleSelect,
  onStartEditStock,
  onChangeStockValue,
  onSaveStock,
  onCancelEditStock,
  onEdit,
  onDelete,
}: AdminProductRowProps) {
  const thumb = optimizeImageUrl(
    getProductImageUrl(p.files, 'large') || p.image || '',
    IMAGE_WIDTHS.thumb,
  )
  const status = getProductStatus(p)
  const { mainLabel, subLabel } = getCategoryPathParts(p, categories)

  return (
    <tr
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
            checked={selected}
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
            <p className="max-w-[260px] truncate font-semibold text-[#1A2433]">{p.name}</p>
            <p className="text-[11px] text-[#6B7280]">{p.unit}</p>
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
        <span className="font-bold text-[#1A2433]">{formatDram(p.price)}</span>
        {p.oldPrice && p.oldPrice > p.price && (
          <span className="ml-1.5 text-[11px] text-[#9CA3AF] line-through">
            {formatDram(p.oldPrice)}
          </span>
        )}
      </td>
      <td className="px-3 py-3">
        <ProductStockCell
          product={p}
          isEditing={isEditingStock}
          editingValue={editingStockValue}
          editError={stockEditError}
          isSaving={isSavingStock}
          onStartEdit={onStartEditStock}
          onChangeValue={onChangeStockValue}
          onSave={onSaveStock}
          onCancel={onCancelEditStock}
        />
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
}
