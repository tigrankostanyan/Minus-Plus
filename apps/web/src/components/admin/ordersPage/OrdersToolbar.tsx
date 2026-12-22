import { Search } from 'lucide-react'
import { AdminSelect } from '~/components/admin/AdminFormControls'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { SEARCH_MAX_LENGTH } from '~/utils/searchValidation'

const STATUS_TABS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'Բոլորը' },
  { value: 'PENDING_APPROVAL', label: 'Սպասում է հաստատման' },
  { value: 'CONFIRMED', label: 'Հաստատված' },
  { value: 'CANCELLED', label: 'Չեղարկված' },
]

interface OrdersToolbarProps {
  statusFilter: string
  paymentFilter: string
  searchQuery: string
  searchError: string | null
  sseConnected: boolean
  reviewCount: number
  onStatusChange: (status: string) => void
  onPaymentChange: (payment: string) => void
  onSearchChange: (raw: string) => void
  onSearchBlur: () => void
  onOpenReview: () => void
}

export function OrdersToolbar({
  statusFilter,
  paymentFilter,
  searchQuery,
  searchError,
  sseConnected,
  reviewCount,
  onStatusChange,
  onPaymentChange,
  onSearchChange,
  onSearchBlur,
  onOpenReview,
}: OrdersToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 pt-4">
      <div className="flex flex-wrap items-center gap-5">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => onStatusChange(tab.value)}
              className={`border-b-2 pb-3.5 text-xs font-semibold transition-colors ${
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

      <div className="flex flex-wrap items-center gap-2 pb-3">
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

        <div className="min-w-[175px]">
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

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            id="admin-orders-search"
            name="q"
            type="text"
            maxLength={SEARCH_MAX_LENGTH}
            aria-label="Փնտրել պատվերներ"
            aria-invalid={Boolean(searchError)}
            value={searchQuery}
            onBlur={onSearchBlur}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Համար, անուն, հեռախոս..."
            className={`w-48 rounded-lg border bg-[#F8FAFC] py-2 pr-3 pl-8 text-xs text-[#1E293B] outline-none focus:bg-white sm:w-56 ${
              searchError
                ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                : 'border-[#E2E8F0] focus:border-[#10B468]'
            }`}
          />
          <SearchValidationAlert
            message={searchError}
            className="right-0 left-auto w-max max-w-xs"
          />
        </div>
      </div>
    </div>
  )
}
