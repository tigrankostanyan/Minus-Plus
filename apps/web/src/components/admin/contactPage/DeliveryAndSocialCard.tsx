import { Plus, X } from 'lucide-react'

interface DeliveryAndSocialCardProps {
  freeDeliveryThreshold: string
  onFreeDeliveryThresholdChange: (value: string) => void
  deliveryFee: string
  onDeliveryFeeChange: (value: string) => void
  defaultDistrict: string
  onDefaultDistrictChange: (value: string) => void
  deliveryDuration: string
  onDeliveryDurationChange: (value: string) => void
  districts: string[]
  newDistrict: string
  onNewDistrictChange: (value: string) => void
  onAddDistrict: () => void
  onRemoveDistrict: (district: string) => void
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
  deliveryFee,
  onDeliveryFeeChange,
  defaultDistrict,
  onDefaultDistrictChange,
  deliveryDuration,
  onDeliveryDurationChange,
  districts,
  newDistrict,
  onNewDistrictChange,
  onAddDistrict,
  onRemoveDistrict,
  facebook,
  onFacebookChange,
  instagram,
  onInstagramChange,
  whatsapp,
  onWhatsappChange,
  telegram,
  onTelegramChange,
}: DeliveryAndSocialCardProps) {
  return (
    <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
      <h3 className="text-sm font-bold text-[#1A2433]">Առաքում և սոցցանցեր</h3>
      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
        <div className="flex flex-col justify-end">
          <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
            Անվճար առաքման շեմ (֏)
          </label>
          <input
            type="number"
            min={0}
            value={freeDeliveryThreshold}
            onChange={(e) => onFreeDeliveryThresholdChange(e.target.value)}
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>
        <div className="flex flex-col justify-end">
          <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
            Առաքման վճար (֏)
          </label>
          <input
            type="number"
            min={0}
            value={deliveryFee}
            onChange={(e) => onDeliveryFeeChange(e.target.value)}
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>
        <div className="flex flex-col justify-end">
          <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
            Հիմնական տարածք
          </label>
          <input
            type="text"
            value={defaultDistrict}
            onChange={(e) => onDefaultDistrictChange(e.target.value)}
            className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
          />
        </div>
        <div className="flex flex-col justify-end">
          <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
            Առաքման միջին տևողություն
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

      <div className="space-y-2.5">
        <span className="block text-xs font-semibold text-[#374151]">
          Առաքման հասանելի բնակավայրեր
        </span>
        <div className="flex flex-wrap gap-2">
          {districts.map((d) => (
            <span
              key={d}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3 py-1 text-xs font-semibold text-[#0E9F5A]"
            >
              <span>{d}</span>
              <button
                type="button"
                onClick={() => onRemoveDistrict(d)}
                className="text-[#0E9F5A]/70 hover:text-rose-600"
                aria-label={`Հեռացնել ${d}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newDistrict}
            onChange={(e) => onNewDistrictChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                onAddDistrict()
              }
            }}
            placeholder="Ավելացնել բնակավայր (օր․ Ք․ Աշտարակ)"
            className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
          />
          <button
            type="button"
            onClick={onAddDistrict}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Ավելացնել</span>
          </button>
        </div>
      </div>

      <div className="space-y-3 border-t border-[#E5E7EB] pt-4">
        <div>
          <span className="block text-xs font-bold text-[#1A2433]">
            Սոցիալական հարթակներ (ֆուտեր)
          </span>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">
            Լրացված հղումները ավտոմատ կցուցադրվեն կայքի ֆուտերի «Սկսել գնումները» կոճակի տակ։ Դատարկ դաշտերը թաքցվում են։
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Facebook
            </label>
            <input
              type="url"
              value={facebook}
              onChange={(e) => onFacebookChange(e.target.value)}
              placeholder="https://facebook.com/plusminus"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Instagram
            </label>
            <input
              type="url"
              value={instagram}
              onChange={(e) => onInstagramChange(e.target.value)}
              placeholder="https://instagram.com/plusminus"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              WhatsApp
            </label>
            <input
              type="url"
              value={whatsapp}
              onChange={(e) => onWhatsappChange(e.target.value)}
              placeholder="https://wa.me/37410500888"
              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Telegram
            </label>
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
