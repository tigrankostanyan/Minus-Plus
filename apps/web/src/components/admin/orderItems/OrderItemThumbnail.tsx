import { useEffect, useState } from 'react'
import { Package, ZoomIn } from 'lucide-react'
import { getProductImageUrl } from '~/lib/media'
import type { AdminOrderItem } from '~/services/adminApi'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

export function resolveOrderItemImageUrl(
  item: AdminOrderItem,
  size: 'thumb' | 'large' = 'thumb',
): string | null {
  const fromFiles = getProductImageUrl(item.product?.files, 'large')
  const raw = item.productImage || fromFiles || item.product?.image || ''
  if (!raw.trim()) return null
  return size === 'large'
    ? optimizeImageUrl(raw, IMAGE_WIDTHS.gallery)
    : optimizeImageUrl(raw, IMAGE_WIDTHS.thumb)
}

export function OrderItemThumbnail({
  item,
  sizeClass = 'h-10 w-10',
  iconClass = 'h-4 w-4',
  roundedClass = 'rounded-lg',
  onClick,
}: {
  item: AdminOrderItem
  sizeClass?: string
  iconClass?: string
  roundedClass?: string
  onClick?: () => void
}) {
  const [failed, setFailed] = useState(false)
  const src = resolveOrderItemImageUrl(item, 'thumb')

  useEffect(() => {
    setFailed(false)
  }, [src])

  const content =
    src && !failed ? (
      <img
        src={src}
        alt={item.productName}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    ) : (
      <Package className={`${iconClass} text-[#94A3B8]`} />
    )

  if (onClick && src && !failed) {
    return (
      <button
        type="button"
        onClick={onClick}
        title="Մեծացնել նկարը"
        className={`group relative flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden ${roundedClass} border border-[#E2E8F0] bg-[#F8FAFC] transition-all hover:border-[#10B468]`}
      >
        {content}
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-all group-hover:bg-black/30 group-hover:opacity-100">
          <ZoomIn className="h-4 w-4" />
        </span>
      </button>
    )
  }

  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden ${roundedClass} border border-[#E2E8F0] bg-[#F8FAFC]`}
    >
      {content}
    </div>
  )
}
