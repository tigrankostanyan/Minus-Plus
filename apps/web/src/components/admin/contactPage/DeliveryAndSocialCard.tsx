import { MapPin, Navigation } from 'lucide-react'
import { formatDram } from '~/utils/format'

interface DeliveryAndSocialCardProps {
  freeDeliveryThreshold: string
  onFreeDeliveryThresholdChange: (value: string) => void
  deliveryFeePerKm: string
  onDeliveryFeePerKmChange: (value: string) => void
  deliveryDuration: string
  onDeliveryDurationChange: (value: string) => void
  address: string
  storeLat: number
  storeLng: number
  facebook: string
  onFacebookChange: (value: string) => void
  instagram: string
  onInstagramChange: (value: string) => void
  whatsapp: string
  onWhatsappChange: (value: string) => void
  telegram: string
  onTelegramChange: (value: string) => void
}

export function DeliveryAndSocialCard({
  freeDeliveryThreshold,
  onFreeDeliveryThresholdChange,
  deliveryFeePerKm,
  onDeliveryFeePerKmChange,
  deliveryDuration,
  onDeliveryDurationChange,
  address,
  storeLat,
  storeLng,
  facebook,
  onFacebookChange,
  instagram,
  onInstagramChange,
  whatsapp,
  onWhatsappChange,
  telegram,
  onTelegramChange,
}: DeliveryAndSocialCardProps) {
  const numericRate = Math.max(0, Math.round(Number(deliveryFeePerKm) || 0))

  return (
    <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
      <h3 className="text-sm font-bold text-[#1A2433]">Առաքում (ըստ կմ-ի) և սոցցանցեր</h3>

      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
        <div className="flex flex-col justify-end">
          <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
            1 կմ-ի արժեքը (֏)
          </label>
          <input
            type="number"
            min={0}
            value={deliveryFeePerKm}
            onChange={(e) => onDeliveryFeePerKmChange(e.target.value)}
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm font-bold text-[#0E9F5A] outline-none focus:border-[#10B468]"
          />
        </div>
        <div className="flex flex-col justify-end">
          <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
            Անվճար շեմ (֏)
          </label>
          <input
            type="number"
            min={0}
            value={freeDeliveryThreshold}
            onChange={(e) => onFreeDeliveryThresholdChange(e.target.value)}
            placeholder="0 = միշտ ըստ կմ-ի"
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>
        <div className="flex flex-col justify-end">
          <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
            Միջին տևողություն
          </label>
          <input
            type="text"
            maxLength={60}
            value={deliveryDuration}
            onChange={(e) => onDeliveryDurationChange(e.target.value)}
            placeholder="35-50 րոպե"
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>
      </div>

      <div className="space-y-2 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3 py-2.5 text-xs text-[#0E9F5A]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Navigation className="h-3.5 w-3.5 shrink-0" />
            Օրինակ՝ 10 կմ × {formatDram(numericRate)} = <strong>{formatDram(10 * numericRate)}</strong>
          </span>
          <span className="text-[11px] font-medium text-[#0E9F5A]/80">
            Անվճար շեմը 0 դնելիս միշտ հաշվարկվում է ըստ կմ-ի
          </span>
        </div>
        <div className="flex items-center gap-1.5 border-t border-[#A8EDCC]/60 pt-2 text-[11px] font-medium text-[#253D4E]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0E9F5A]" />
          <span className="min-w-0 truncate">
            Հաշվարկի սկզբնակետ՝ <strong>{address || 'Ք․ Արթիկ'}</strong>{' '}
            <span className="tabular-nums text-[#64748B]">
              ({storeLat.toFixed(5)}, {storeLng.toFixed(5)})
            </span>
          </span>
        </div>
      </div>

      <div className="space-y-3 border-t border-[#E5E7EB] pt-4">
        <div>
          <span className="block text-xs font-bold text-[#1A2433]">
            Սոցիալական հարթակներ (ֆուտեր)
          </span>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">
            Լրացված հղումները ավտոմատ կցուցադրվեն կայքի ֆուտերում։ Դատարկ դաշտերը թաքցվում են։
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">Facebook</label>
            <input
              type="url"
              value={facebook}
              onChange={(e) => onFacebookChange(e.target.value)}
              placeholder="https://facebook.com/plusminus"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">Instagram</label>
            <input
              type="url"
              value={instagram}
              onChange={(e) => onInstagramChange(e.target.value)}
              placeholder="https://instagram.com/plusminus"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">WhatsApp</label>
            <input
              type="url"
              value={whatsapp}
              onChange={(e) => onWhatsappChange(e.target.value)}
              placeholder="https://wa.me/37410500888"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">Telegram</label>
            <input
              type="url"
              value={telegram}
              onChange={(e) => onTelegramChange(e.target.value)}
              placeholder="https://t.me/plusminus"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
