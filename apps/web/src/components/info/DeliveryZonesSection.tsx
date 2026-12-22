import { useMemo } from 'react'
import { MapPin, Phone } from 'lucide-react'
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
  phone?: string
  defaultDistrict?: string
}

export function DeliveryZonesSection({
  phone = '',
  defaultDistrict = 'Ք. Արթիկ',
}: DeliveryZonesSectionProps) {
  const { contact } = useStoreConfig()

  const zones = useMemo(() => {
    const fromConfig = contact?.deliveryDistricts?.filter((d) => d.trim().length > 0)
    return fromConfig && fromConfig.length > 0 ? fromConfig : DEFAULT_DELIVERY_ZONES
  }, [contact?.deliveryDistricts])

  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined

  return (
    <div className="flex h-full flex-col justify-between rounded-[10px] border border-[#E5E8EC] bg-white p-5 sm:p-7">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold tracking-[0.14em] text-[#0E9F5A] uppercase">
              Սպասարկման գոտի
            </p>
            <h2
              id="delivery-zones-heading"
              className="mt-1.5 text-xl font-extrabold tracking-[-0.02em] text-[#1A2433] sm:text-2xl"
            >
              Առաքման տարածքներ
            </h2>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#C6F1DC] bg-[#F3FDF8] px-2.5 py-1 text-xs font-bold text-[#0E9F5A] tabular-nums">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span>{zones.length} բնակավայր</span>
          </span>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#5B6470] sm:text-sm">
          Միասնական առաքման սակագինը գործում է {defaultDistrict}-ում և ցանկում նշված բոլոր
          հարակից համայնքներում։
        </p>

        <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {zones.map((zone) => {
            const isPrimary = zone.trim() === defaultDistrict.trim()
            return (
              <li
                key={zone}
                className={`flex items-center gap-2 rounded-[6px] border px-3 py-2 text-xs font-semibold transition-colors sm:text-[13px] ${
                  isPrimary
                    ? 'border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]'
                    : 'border-[#E8ECEF] bg-[#FAFBFB] text-[#1A2433]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    isPrimary ? 'bg-[#10B468]' : 'bg-[#CBD5E1]'
                  }`}
                />
                <span className="truncate">{zone}</span>
              </li>
            )
          })}
        </ul>
      </div>

      <p className="mt-6 border-t border-[#EEF0F3] pt-4 text-xs leading-relaxed text-[#5B6470]">
        Ցանկում չնշված կամ հեռավոր բնակավայրերի առաքման արժեքն ու ժամկետը ճշտվում է անհատապես
        {phone ? (
          <>
            ՝{' '}
            <a
              href={telHref}
              className="inline-flex items-center gap-1 font-bold text-[#0E9F5A] transition-colors hover:underline"
            >
              <Phone className="h-3 w-3 shrink-0" />
              <span>{phone}</span>
            </a>
          </>
        ) : null}
        ։
      </p>
    </div>
  )
}
