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
          alt={item.productName}
          className="max-h-[70vh] w-full rounded-lg bg-[#F8FAFC] object-contain"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-[#1A2433]">{item.productName}</p>
          <span className="shrink-0 rounded-lg bg-[#E6FCF1] px-2.5 py-1 text-xs font-extrabold text-[#0E9F5A]">
            ×{item.quantity}
          </span>
        </div>
      </div>
    </div>
  )
}
