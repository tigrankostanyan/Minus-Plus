import { Camera, Trash2 } from 'lucide-react'
import { StatusPill } from '~/components/admin/AdminUi'
import { getPromoBannerImageUrl } from '~/lib/media'
import type { AdminCategory, AdminPromoBanner } from '~/services/adminApi'

interface PromoBannersTabGridProps {
  banners: AdminPromoBanner[]
  categories: AdminCategory[]
  togglingKey: string | null
  onToggleActive: (banner: AdminPromoBanner) => void
  onEdit: (banner: AdminPromoBanner) => void
  onDelete: (banner: AdminPromoBanner, categoryLabel: string) => void
}

export function PromoBannersTabGrid({
  banners,
  categories,
  togglingKey,
  onToggleActive,
  onEdit,
  onDelete,
}: PromoBannersTabGridProps) {
  const promoRowBanners = banners.filter(
    (b) => (b.placement ?? 'promo_row') === 'promo_row',
  )

  return (
    <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
      {promoRowBanners.map((b) => {
        const img = getPromoBannerImageUrl(b.files, 'large') || b.image
        const categoryLabel =
          categories.find((c) => c.slug === b.category)?.name || b.category
        return (
          <div
            key={b.dbId}
            className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E5E7EB] bg-white"
          >
            <div className="group/banner relative aspect-[16/9] w-full overflow-hidden bg-[#F8FAFC]">
              <img
                src={img}
                alt={categoryLabel}
                className="h-full w-full object-cover transition-transform duration-300 group-hover/banner:scale-[1.02]"
              />
              <button
                type="button"
                onClick={() => onEdit(b)}
                className="absolute inset-0 z-10 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover/banner:bg-black/30"
              >
                <span className="flex scale-95 items-center gap-2 rounded-lg bg-white/95 px-3.5 py-2 text-xs font-bold text-[#1A2433] opacity-0 shadow-lg backdrop-blur-xs transition-all duration-200 group-hover/banner:scale-100 group-hover/banner:opacity-100">
                  <Camera className="h-4 w-4 text-[#10B468]" />
                  <span>Խմբագրել նկարը</span>
                </span>
              </button>
              <div className="absolute top-2.5 right-2.5 z-20">
                <button
                  type="button"
                  disabled={togglingKey === `banner-${b.dbId}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggleActive(b)
                  }}
                  className="disabled:opacity-60"
                >
                  <StatusPill tone={b.isActive ? 'emerald' : 'amber'}>
                    {b.isActive ? 'Ակտիվ' : 'Անջատված'}
                  </StatusPill>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <span className="truncate text-xs font-bold text-[#1A2433]">
                {categoryLabel}
              </span>
              <div className="flex shrink-0 items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onEdit(b)}
                  className="font-semibold text-[#0E9F5A] hover:underline"
                >
                  Խմբագրել
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(b, categoryLabel)}
                  className="rounded-lg p-1 text-[#9CA3AF] hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
