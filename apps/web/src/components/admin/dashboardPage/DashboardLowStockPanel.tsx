import { Link } from '@tanstack/react-router'
import { AlertTriangle, ArrowRight } from 'lucide-react'
import { StatusPill } from '~/components/admin/AdminUi'
import { getProductImageUrl } from '~/lib/media'
import type { DashboardAnalyticsResponse } from '~/services/adminApi'
import { formatDram } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

interface DashboardLowStockPanelProps {
  items: DashboardAnalyticsResponse['lowStockList'] | undefined
}

export function DashboardLowStockPanel({ items }: DashboardLowStockPanelProps) {
  return (
    <div className="flex flex-col rounded-xl border border-[#E5E7EB] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)] xl:col-span-7">
      <div className="flex items-center justify-between border-b border-[#F1F5F9] px-6 py-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <h2 className="text-base font-extrabold text-[#1E293B]">Քիչ մնացորդով ապրանքներ</h2>
        </div>
        <Link
          to="/admin/products"
          className="inline-flex items-center gap-1 text-xs font-bold text-[#10B468] hover:text-[#0E9F5A]"
        >
          <span>Կառավարել պահեստը</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {!items?.length ? (
        <div className="flex min-h-[200px] flex-1 items-center justify-center p-8 text-center text-xs text-[#64748B]">
          Բոլոր ապրանքների մնացորդը բավարար է
        </div>
      ) : (
        <div className="flex-1 divide-y divide-[#F1F5F9] px-2 py-2">
          {items.map((item) => {
            const thumb = optimizeImageUrl(
              getProductImageUrl(item.files, 'large') || item.image || '',
              IMAGE_WIDTHS.thumb,
            )
            return (
              <div
                key={item.dbId}
                className="flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 transition-colors hover:bg-[#F8FAFC]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <img
                    src={thumb}
                    alt={item.name}
                    width={44}
                    height={44}
                    loading="lazy"
                    decoding="async"
                    className="h-11 w-11 shrink-0 rounded-xl border border-[#E5E7EB] object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#1A2433]">{item.name}</p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      {item.categoryLabel} · {formatDram(item.price)}
                    </p>
                  </div>
                </div>
                <StatusPill tone={item.stock <= 0 ? 'rose' : 'amber'}>
                  {item.stock <= 0 ? 'Սպառված է' : `Մնացել է ${item.stock} հատ`}
                </StatusPill>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
