import { Pencil, Trash2 } from 'lucide-react'
import { StatusPill } from '~/components/admin/AdminUi'
import { getDealImageUrl } from '~/lib/media'
import type { AdminDeal } from '~/services/adminApi'
import { formatDram } from '~/utils/format'

interface DealsTabTableProps {
  deals: AdminDeal[]
  togglingKey: string | null
  onToggleActive: (deal: AdminDeal) => void
  onEdit: (deal: AdminDeal) => void
  onDelete: (deal: AdminDeal) => void
}

export function DealsTabTable({
  deals,
  togglingKey,
  onToggleActive,
  onEdit,
  onDelete,
}: DealsTabTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[700px] text-left text-xs">
        <thead className="border-b border-[#F1F5F9] bg-[#F8FAFC] text-[#64748B]">
          <tr>
            <th className="px-5 py-3 font-semibold">Առաջարկ</th>
            <th className="px-3 py-3 font-semibold">Ապրանք</th>
            <th className="px-3 py-3 font-semibold">Ակցիայի գին</th>
            <th className="px-3 py-3 font-semibold">Տևողություն</th>
            <th className="px-3 py-3 font-semibold">Կարգավիճակ</th>
            <th className="px-5 py-3 text-right font-semibold">Գործողություն</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F3F4F6]">
          {deals.map((d) => {
            const img = getDealImageUrl(d.files, 'large') || d.image
            return (
              <tr key={d.dbId} className="hover:bg-[#FAFAFB]">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <img
                      src={img}
                      alt={d.name}
                      className="h-10 w-10 shrink-0 rounded-lg border border-[#E5E7EB] object-cover"
                    />
                    <div>
                      <p className="font-semibold text-[#1A2433]">{d.name}</p>
                      <p className="text-[11px] text-[#6B7280]">{d.producer}</p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3.5 font-mono text-[#4B5563]">
                  {d.productId}
                </td>
                <td className="px-3 py-3.5 whitespace-nowrap">
                  <span className="font-bold text-[#0E9F5A]">
                    {formatDram(d.price)}
                  </span>
                  <span className="ml-1.5 text-[11px] text-[#9CA3AF] line-through">
                    {formatDram(d.oldPrice)}
                  </span>
                </td>
                <td className="px-3 py-3.5 text-[#4B5563]">
                  {d.endsAtOffsetHours} ժամ
                </td>
                <td className="px-3 py-3.5">
                  <button
                    type="button"
                    disabled={togglingKey === `deal-${d.dbId}`}
                    onClick={() => onToggleActive(d)}
                    className="disabled:opacity-60"
                  >
                    <StatusPill tone={d.isActive ? 'emerald' : 'amber'}>
                      {d.isActive ? 'Ակտիվ' : 'Անջատված'}
                    </StatusPill>
                  </button>
                </td>
                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(d)}
                      className="inline-flex items-center gap-1 font-semibold text-[#0E9F5A] hover:underline"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Խմբագրել</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(d)}
                      className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
