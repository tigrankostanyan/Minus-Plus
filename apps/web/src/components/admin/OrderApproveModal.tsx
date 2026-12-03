import { useEffect, useState } from 'react'
import { CheckCircle2, Clock, MapPin, Phone, User } from 'lucide-react'
import {
  DELIVERY_TIMEFRAME_PRESETS,
  formatConfirmedOrderMessage,
  getPaymentMethodLabel,
} from '~/constants/orders'
import { useToastActions } from '~/context/ToastContext'
import { updateOrderStatus, type AdminOrder } from '~/services/adminApi'
import { formatDram } from '~/utils/format'
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS } from './AdminFormControls'
import { AdminModal, formatAdminDate } from './AdminUi'

export function OrderApproveModal({
  open,
  onClose,
  order,
  onApproved,
}: {
  open: boolean
  onClose: () => void
  order: AdminOrder | null
  onApproved: (updated: AdminOrder) => void
}) {
  const { showToast } = useToastActions()
  const [timeframe, setTimeframe] = useState<string>(DELIVERY_TIMEFRAME_PRESETS[0])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!order) return
    setTimeframe(order.deliveryTimeframe || DELIVERY_TIMEFRAME_PRESETS[0])
    setError(null)
  }, [order])

  if (!order) return null

  const cleanTimeframe = timeframe.trim()

  const handleApprove = async () => {
    if (saving) return
    if (!cleanTimeframe) {
      setError('Խնդրում ենք ընտրել կամ մուտքագրել առաքման ժամկետը')
      return
    }

    setSaving(true)
    setError(null)
    try {
      const updated = await updateOrderStatus(order.id, {
        status: 'CONFIRMED',
        deliveryTimeframe: cleanTimeframe,
      })
      showToast(`Պատվեր #${order.orderNumber}-ը հաստատվեց (${cleanTimeframe})`)
      onApproved(updated)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց հաստատել պատվերը')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title={`Հաստատել պատվերը #${order.orderNumber}`}
      subtitle={`Գրանցված է՝ ${formatAdminDate(order.createdAt)}`}
      maxWidth="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
          >
            Չեղարկել
          </button>
          <button
            type="button"
            onClick={() => void handleApprove()}
            disabled={saving || !cleanTimeframe}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3BB77E] px-5 py-2 text-xs font-bold text-white hover:bg-[#249360] disabled:opacity-60"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{saving ? 'Հաստատվում է...' : 'Հաստատել'}</span>
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2 rounded-xl border border-[#EFEFF2] bg-[#FAFAFB] p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-[#1F2937]">
              <User className="h-3.5 w-3.5 text-[#3BB77E]" />
              <span>{order.customerName}</span>
            </div>
            <span className="font-extrabold text-[#18754B]">{formatDram(order.total)}</span>
          </div>
          <div className="flex items-center gap-2 text-[#4B5563]">
            <Phone className="h-3.5 w-3.5 text-[#3BB77E]" />
            <a
              href={`tel:${order.phone.replace(/[^\d+]/g, '')}`}
              className="font-semibold text-[#249360] hover:underline"
            >
              {order.phone}
            </a>
            <span className="text-[#9CA3AF]">·</span>
            <span>{getPaymentMethodLabel(order.paymentMethod)}</span>
          </div>
          <div className="flex items-start gap-2 text-[#4B5563]">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3BB77E]" />
            <span>
              <strong className="text-[#1F2937]">{order.deliveryDistrict}</strong> — {order.address}
            </span>
          </div>
          {order.notes && (
            <p className="border-t border-[#E5E7EB] pt-1.5 text-[#4B5563]">
              <strong className="text-[#1F2937]">Նշում՝</strong> {order.notes}
            </p>
          )}
        </div>

        <div className="space-y-2.5">
          <label className={ADMIN_LABEL_CLASS}>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#3BB77E]" />
              <span>Ընտրեք առաքման ժամկետը *</span>
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            {DELIVERY_TIMEFRAME_PRESETS.map((preset) => {
              const selected = timeframe.trim() === preset
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setTimeframe(preset)
                    setError(null)
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                    selected
                      ? 'border-[#3BB77E] bg-[#DEF9EC] text-[#18754B]'
                      : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#BCE3C9]'
                  }`}
                >
                  {preset}
                </button>
              )
            })}
          </div>
          <input
            type="text"
            maxLength={120}
            value={timeframe}
            onChange={(e) => {
              setTimeframe(e.target.value)
              if (error) setError(null)
            }}
            placeholder="Կամ մուտքագրեք այլ ժամկետ, օր.՝ 45-60 րոպե"
            className={ADMIN_INPUT_CLASS}
          />
        </div>

        {cleanTimeframe && (
          <div className="rounded-xl border border-[#BCE3C9] bg-[#F3FBF7] p-3 text-xs text-[#145335]">
            <p className="mb-1 text-[11px] font-bold text-[#18754B]">
              Հաճախորդին ցուցադրվող հաղորդագրությունը՝
            </p>
            <p className="leading-relaxed font-semibold">
              {formatConfirmedOrderMessage(order.customerName, order.orderNumber, cleanTimeframe)}
            </p>
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </div>
    </AdminModal>
  )
}
