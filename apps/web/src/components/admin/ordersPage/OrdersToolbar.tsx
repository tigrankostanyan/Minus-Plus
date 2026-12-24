import { Search } from 'lucide-react'
import { AdminSelect } from '~/components/admin/AdminFormControls'

const STATUS_TABS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'Բոլորը' },
  { value: 'PENDING_APPROVAL', label: 'Սպասում է' },
  { value: 'CONFIRMED', label: 'Հաստատված' },
  { value: 'OUT_FOR_DELIVERY', label: 'Ճանապարհին' },
  { value: 'DELIVERED', label: 'Առաքված' },
  { value: 'CANCELLED', label: 'Չեղարկված' },
]

interface OrdersToolbarProps {
  statusFilter: string
  paymentFilter: string
  searchInput: string
  sseConnected: boolean
  reviewCount: number
  onStatusChange: (status: string) => void
  onPaymentChange: (payment: string) => void
  onSearchChange: (value: string) => void
  onOpenReview: () => void
}

export function OrdersToolbar({
  statusFilter,
  paymentFilter,
  searchInput,
  sseConnected,
  reviewCount,
  onStatusChange,
  onPaymentChange,
  onSearchChange,
  onOpenReview,
}: OrdersToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="flex w-full items-center gap-4 overflow-x-auto sm:w-auto sm:flex-wrap sm:gap-5">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => onStatusChange(tab.value)}
              className={`shrink-0 whitespace-nowrap border-b-2 pb-3 text-xs font-semibold transition-colors sm:pb-3.5 ${
                active
                  ? 'border-[#10B468] font-bold text-[#1A2433]'
                  : 'border-transparent text-[#64748B] hover:text-[#1A2433]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <div className="flex w-full flex-wrap items-center gap-2 pb-3 sm:w-auto">
        <span
          title={sseConnected ? 'Իրական ժամանակի կապը ակտիվ է' : 'Ավտոմատ թարմացում (polling)...'}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
            sseConnected
              ? 'border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              sseConnected ? 'animate-pulse bg-[#10B468]' : 'bg-amber-500'
            }`}
          />
          <span>{sseConnected ? 'Live' : 'Polling'}</span>
        </span>

        {reviewCount > 0 && (
          <button
            type="button"
            onClick={onOpenReview}
            className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
          >
            Ձեռքով ստուգում ({reviewCount})
          </button>
        )}

        <label className="relative block w-full min-w-0 sm:w-auto sm:min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={searchInput}
            maxLength={100}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Համար, անուն, հեռախոս"
            aria-label="Որոնել պատվերներ"
            className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white pl-8 pr-2.5 text-xs text-[#1A2433] outline-none placeholder:text-[#94A3B8] focus:border-[#10B468] sm:h-8"
          />
        </label>

        <div className="w-full min-w-0 sm:w-auto sm:min-w-[175px]">
          <AdminSelect
            size="sm"
            value={paymentFilter}
            ariaLabel="Վճարման տեսակ"
            onChange={onPaymentChange}
            options={[
              { value: 'all', label: 'Բոլոր վճարումները' },
              { value: 'cash', label: 'Կանխիկ' },
              { value: 'card', label: 'Քարտով' },
            ]}
          />
        </div>
      </div>
    </div>
  )
}
