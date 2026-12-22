import { useMemo } from 'react'
import { BadgeCheck, Clock, MapPin, Phone, Truck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'

export const DEFAULT_DELIVERY_ZONES = [
  'Ք. Արթիկ',
  'Ք. Գյումրի',
  'Ք. Մարալիկ',
  'Պեմզաշեն',
  'Հառիճ',
  'Սարատակ',
  'Հովտաշեն',
  'Նոր Կյանք',
  'Փանիկ',
  'Արևշատ',
  'Մեծ Մանթաշ',
  'Փոքր Մանթաշ',
]

interface DeliveryZonesSectionProps {
  deliveryFee?: number
  freeThreshold?: number
  workingHours?: string
  phone?: string
  defaultDistrict?: string
  deliveryDuration?: string
}

export function DeliveryZonesSection({
  deliveryFee = 800,
  freeThreshold = 10000,
  workingHours = '09:00–23:00',
  phone = '',
  defaultDistrict = 'Ք. Արթիկ',
  deliveryDuration = '35-50 րոպե',
}: DeliveryZonesSectionProps) {
  const { contact } = useStoreConfig()

  const zones = useMemo(() => {
    const fromConfig = contact?.deliveryDistricts?.filter((d) => d.trim().length > 0)
    return fromConfig && fromConfig.length > 0 ? fromConfig : DEFAULT_DELIVERY_ZONES
  }, [contact?.deliveryDistricts])

  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined
  const formattedFee =
    deliveryFee === 0 ? 'Անվճար' : `${deliveryFee.toLocaleString('en-US')} Դ`
  const formattedFreeThreshold =
    freeThreshold === 0
      ? 'Բոլոր պատվերների համար'
      : `${freeThreshold.toLocaleString('en-US')} Դ-ից սկսած`

  return (
    <section
      aria-labelledby="delivery-zones-heading"
      className="rounded-3xl border border-[#DCEEE4] bg-white p-5 shadow-[0_10px_28px_-18px_rgba(37,61,78,0.12)] sm:p-7 lg:p-8"
    >
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DEF9EC] text-[#0E9F5A]">
              <MapPin className="h-4.5 w-4.5" />
            </div>
            <h2
              id="delivery-zones-heading"
              className="text-lg font-extrabold tracking-tight text-[#253D4E] sm:text-2xl"
            >
              Առաքման տարածքներ և սակագներ
            </h2>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[#47525A] sm:text-sm">
            Առաքումն իրականացվում է {defaultDistrict}-ում և հարակից համայնքներում՝ ամեն օր{' '}
            {workingHours}։
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {zones.map((zone) => {
              const isPrimary = zone.trim() === defaultDistrict.trim()
              return (
                <span
                  key={zone}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    isPrimary
                      ? 'border-[#BCE3C9] bg-[#DEF9EC]/80 text-[#0E9F5A]'
                      : 'border-[#ECECEC] bg-[#F8FAF9] text-[#253D4E]'
                  }`}
                >
                  <MapPin
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isPrimary ? 'text-[#0E9F5A]' : 'text-[#8A949E]'
                    }`}
                  />
                  <span>{zone}</span>
                </span>
              )
            })}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[#47525A]">
            Հեռավոր կամ ցանկում չնշված բնակավայրերի առաքման արժեքն ու ժամկետը ճշտվում է
            անհատապես
            {phone ? (
              <>
                ՝{' '}
                <a
                  href={telHref}
                  className="inline-flex items-center gap-1 font-bold text-[#0E9F5A] hover:underline"
                >
                  <Phone className="h-3 w-3" />
                  <span>{phone}</span>
                </a>
              </>
            ) : null}
            ։
          </p>
        </div>

        <div className="lg:col-span-5">
          <div className="divide-y divide-[#DCEEE4] rounded-2xl border border-[#BCE3C9] bg-[#F3FBF7] px-5 py-2">
            <div className="flex items-center justify-between gap-3 py-3.5">
              <span className="flex items-center gap-2.5 text-xs font-semibold text-[#47525A] sm:text-sm">
                <Clock className="h-4 w-4 shrink-0 text-[#0E9F5A]" />
                <span>Միջին ժամկետ</span>
              </span>
              <span className="text-sm font-extrabold text-[#253D4E]">{deliveryDuration}</span>
            </div>

            <div className="flex items-center justify-between gap-3 py-3.5">
              <span className="flex items-center gap-2.5 text-xs font-semibold text-[#47525A] sm:text-sm">
                <Truck className="h-4 w-4 shrink-0 text-[#0E9F5A]" />
                <span>Ստանդարտ առաքում</span>
              </span>
              <span className="text-sm font-extrabold text-[#253D4E]">{formattedFee}</span>
            </div>

            <div className="flex items-center justify-between gap-3 py-3.5">
              <span className="flex items-center gap-2.5 text-xs font-semibold text-[#0E9F5A] sm:text-sm">
                <BadgeCheck className="h-4 w-4 shrink-0 text-[#0E9F5A]" />
                <span>Անվճար առաքում</span>
              </span>
              <span className="text-sm font-extrabold text-[#0E9F5A]">
                {formattedFreeThreshold}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
