import { Link } from '@tanstack/react-router'
import { AlertTriangle, MapPin, Phone, Trash2 } from 'lucide-react'
import {
  OTHER_DISTRICT_VALUE,
  type DeliveryConfig,
  type DeliveryQuote,
} from '~/utils/deliveryZones'

interface CheckoutDeliverySectionProps {
  deliveryConfig: DeliveryConfig
  selectedDistrict: string
  customDistrict: string
  deliveryQuote: DeliveryQuote
  onSelectDistrict: (value: string) => void
  onCustomDistrictChange: (value: string) => void
  onSwitchZone: (zone: string) => void
  onClearLocation: () => void
}

export function CheckoutDeliverySection({
  deliveryConfig,
  selectedDistrict,
  customDistrict,
  deliveryQuote,
  onSelectDistrict,
  onCustomDistrictChange,
  onSwitchZone,
  onClearLocation,
}: CheckoutDeliverySectionProps) {
  const telHref = deliveryConfig.phone
    ? `tel:${deliveryConfig.phone.replace(/[^\d+]/g, '')}`
    : undefined

  return (
    <div className="space-y-2.5">
      <div>
        <label htmlFor="checkout-district" className="mb-1 block text-xs font-bold text-[#253D4E]">
          Առաքման բնակավայր *
        </label>
        <select
          id="checkout-district"
          name="deliveryDistrict"
          value={selectedDistrict}
          onChange={(e) => onSelectDistrict(e.target.value)}
          className="input-field bg-white"
        >
          {deliveryConfig.zones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
          <option value={OTHER_DISTRICT_VALUE}>Այլ բնակավայր (անհատական պայմաններ)</option>
        </select>
      </div>

      {selectedDistrict === OTHER_DISTRICT_VALUE && (
        <div>
          <label
            htmlFor="checkout-custom-district"
            className="mb-1 block text-xs font-bold text-[#253D4E]"
          >
            Նշեք բնակավայրը
          </label>
          <input
            id="checkout-custom-district"
            name="customDistrict"
            type="text"
            value={customDistrict}
            onChange={(e) => onCustomDistrictChange(e.target.value)}
            placeholder="Օրինակ՝ Երևան"
            className="input-field"
          />
        </div>
      )}

      {deliveryQuote.status === 'standard' && deliveryQuote.zoneMismatch && (
        <div
          role="alert"
          className="flex flex-wrap items-start gap-2 rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="font-semibold">
              {deliveryQuote.zoneMismatch.source === 'map'
                ? `Քարտեզի կետը գտնվում է «${deliveryQuote.zoneMismatch.detectedZone}» բնակավայրում, իսկ ընտրված է «${deliveryQuote.zone}»։`
                : `Հասցեում նշված է «${deliveryQuote.zoneMismatch.detectedZone}», իսկ ընտրված է «${deliveryQuote.zone}»։`}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSwitchZone(deliveryQuote.zoneMismatch!.detectedZone)}
                className="rounded-[6px] bg-amber-600 px-2.5 py-1 font-bold text-white transition-colors hover:bg-amber-700"
              >
                Փոխել «{deliveryQuote.zoneMismatch.detectedZone}»
              </button>
              {deliveryQuote.zoneMismatch.source === 'map' && (
                <button
                  type="button"
                  onClick={onClearLocation}
                  className="inline-flex items-center gap-1 rounded-[6px] border border-amber-300 bg-white px-2.5 py-1 font-bold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Հեռացնել կետը</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {deliveryQuote.status === 'individual' && (
        <div
          role="alert"
          className="space-y-2 rounded-[10px] border border-amber-200 bg-amber-50/90 p-3 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="min-w-0 space-y-1">
              <p className="font-bold">
                {deliveryQuote.reason === 'outside_map_location'
                  ? `Քարտեզում նշված «${deliveryQuote.requestedZone}» բնակավայրի առաքման պայմանները ճշտվում են անհատապես`
                  : `«${deliveryQuote.requestedZone}» բնակավայրի առաքման պայմանները ճշտվում են անհատապես`}
              </p>
              <p className="text-[11px] leading-relaxed text-amber-900/90">
                Այս բնակավայրի համար ստանդարտ սակագինը չի կիրառվում և առցանց ինքնուրույն
                հաստատումը ժամանակավորապես հասանելի չէ։ Ստանդարտ առաքումը գործում է՝{' '}
                <strong>{deliveryQuote.zones.join(', ')}</strong>։
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {telHref && (
              <a
                href={telHref}
                className="inline-flex items-center gap-1 rounded-[6px] bg-[#0E9F5A] px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#0B874B]"
              >
                <Phone className="h-3 w-3" />
                <span>{deliveryQuote.phone}</span>
              </a>
            )}
            <Link
              to="/contact"
              className="inline-flex items-center rounded-[6px] border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-bold text-amber-950 transition-colors hover:bg-amber-100"
            >
              Կապ մեզ հետ
            </Link>
            {deliveryQuote.reason === 'outside_map_location' && (
              <button
                type="button"
                onClick={onClearLocation}
                className="inline-flex items-center gap-1 rounded-[6px] border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-amber-950 transition-colors hover:bg-amber-100"
              >
                <Trash2 className="h-3 w-3" />
                <span>Հեռացնել քարտեզի կետը</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
