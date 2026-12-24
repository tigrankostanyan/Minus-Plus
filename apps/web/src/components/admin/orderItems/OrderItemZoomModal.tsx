import { X } from 'lucide-react'
import type { AdminOrderItem } from '~/services/adminApi'

export function OrderItemZoomModal({
  item,
  imageUrl,
  onClose,
}: {
  item: AdminOrderItem
  imageUrl: string
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-[#1A2433]/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={item.productName}
        className="relative max-w-lg overflow-hidden rounded-xl bg-white p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Փակել նկարը"
          className="absolute top-3 right-3 rounded-lg bg-white/90 p-1.5 text-[#475569] shadow hover:bg-white hover:text-[#1A2433]"
        >
          <X className="h-4 w-4" />
        </button>
        <img
          src={imageUrl}
          alt={item.variantLabel ? `${item.productName} — ${item.variantLabel}` : item.productName}
          className="max-h-[70vh] w-full rounded-lg bg-[#F8FAFC] object-contain"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1A2433]">{item.productName}</p>
            {item.variantLabel && (
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-semibold text-[#334155]">
                {item.variantColor && (
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-[3px] border border-black/15"
                    style={{ backgroundColor: item.variantColor }}
                  />
                )}
                <span>{item.variantLabel}</span>
              </p>
            )}
          </div>
          <span className="shrink-0 rounded-lg bg-[#E6FCF1] px-2.5 py-1 text-xs font-extrabold text-[#0E9F5A]">
            ×{item.quantity}
          </span>
        </div>
      </div>
    </div>
  )
}
