import { AdminSelect } from '~/components/admin/AdminFormControls'

const STATUS_TABS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'Բոլորը' },
  { value: 'PENDING_APPROVAL', label: 'Սպասում է' },
  { value: 'CONFIRMED', label: 'Հաստատված' },
  { value: 'CANCELLED', label: 'Չեղարկված' },
]

interface OrdersToolbarProps {
  statusFilter: string
  paymentFilter: string
  sseConnected: boolean
  reviewCount: number
  onStatusChange: (status: string) => void
  onPaymentChange: (payment: string) => void
  onOpenReview: () => void
}

export function OrdersToolbar({
  statusFilter,
  paymentFilter,
  sseConnected,
  reviewCount,
  onStatusChange,
  onPaymentChange,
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
      </div>
    </div>
  )
}
