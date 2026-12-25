import { Clock } from 'lucide-react'
import type { StoreWorkingStatus } from '~/utils/workingHours'

interface CheckoutPreorderSectionProps {
  storeStatus: StoreWorkingStatus
  selectedTimeframe: string
  onSelectTimeframe: (value: string) => void
  error?: string
}

export function CheckoutPreorderSection({
  storeStatus,
  selectedTimeframe,
  onSelectTimeframe,
  error,
}: CheckoutPreorderSectionProps) {
  if (storeStatus.isOpenNow) return null

  return (
    <div className="space-y-3 rounded-[10px] border border-amber-300 bg-amber-50/90 p-3.5">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
          <Clock className="h-4 w-4" />
        </div>
        <div className="min-w-0 space-y-1 text-xs">
          <p className="font-extrabold text-amber-950">
            Խանութն այս պահին փակ է (աշխատանքային ժամեր՝ {storeStatus.hoursLabel})
          </p>
          <p className="leading-relaxed text-amber-900/90">
            Պատվերն այս պահին չի առաքվի։ Ընտրեք{' '}
            <strong>նախնական պատվերի առաքման ժամը</strong>, և մենք կառաքենք{' '}
            <strong>
              {storeStatus.nextDeliveryDayLabel === 'Այսօր'
                ? 'այսօր առավոտյան՝ Ձեր նշած ժամին'
                : 'վաղը՝ Ձեր նշած ժամին'}
            </strong>
            ։
          </p>
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-bold text-[#253D4E]">
          Նախնական պատվերի առաքման ժամ ({storeStatus.nextDeliveryDayLabel}) *
        </span>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {storeStatus.preorderSlots.map((slot) => {
            const isSelected = selectedTimeframe === slot.value
            return (
              <button
                key={slot.value}
                type="button"
                onClick={() => onSelectTimeframe(slot.value)}
                className={`rounded-[8px] border px-2 py-2 text-center text-[11.5px] font-bold tabular-nums transition-all ${
                  isSelected
                    ? 'border-[#0E9F5A] bg-[#0E9F5A] text-white shadow-xs'
                    : 'border-amber-200 bg-white text-[#253D4E] hover:border-[#10B468] hover:text-[#0E9F5A]'
                }`}
              >
                {slot.label}
              </button>
            )
          })}
        </div>
        {error && (
          <p role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-600">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
