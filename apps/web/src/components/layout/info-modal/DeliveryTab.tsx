import { Clock, CreditCard, MapPin, Truck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { formatDram } from '~/utils/format'

export function DeliveryTab() {
  const { contact } = useStoreConfig()
  const phone = contact?.phone || ''
  const hours = contact?.workingHours?.daily || ''
  const district = contact?.defaultDeliveryDistrict || ''
  const freeThreshold = contact?.freeDeliveryThreshold ?? 0
  const deliveryFee = contact?.deliveryFee ?? 0
  const districts =
    contact?.deliveryDistricts && contact.deliveryDistricts.length > 0
      ? contact.deliveryDistricts
      : district
        ? [district]
        : []

  return (
    <div className="space-y-4 text-xs text-[#4B5862] sm:text-sm">
      <h3 className="text-lg font-extrabold text-[#253D4E]">Առաքման պայմաններ</h3>
      <p className="leading-relaxed">
        {district
          ? `${district}-ում և հարակից համայնքներում պատվերները առաքվում են միջինը 35-50 րոպեում՝ թարմ վիճակում և անմիջապես ձեր դռան մոտ։`
          : 'Պատվերները առաքվում են միջինը 35-50 րոպեում՝ թարմ վիճակում և անմիջապես ձեր դռան մոտ։'}
      </p>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#ECECEC] bg-[#F8FAF9] p-3.5">
          <div className="flex items-center gap-2 font-bold text-[#253D4E]">
            <Truck className="h-4 w-4 text-[#18754B]" />
            <span>Արագ առաքում</span>
          </div>
          <p className="mt-1 text-xs">
            35-50 րոպեում անմիջապես ձեր դռան մոտ
            {freeThreshold > 0
              ? `։ Անվճար առաքում՝ սկսած ${formatDram(freeThreshold)}-ից։`
              : '։'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#ECECEC] bg-[#F8FAF9] p-3.5">
          <div className="flex items-center gap-2 font-bold text-[#253D4E]">
            <CreditCard className="h-4 w-4 text-[#18754B]" />
            <span>Արժեք և վճարում</span>
          </div>
          <p className="mt-1 text-xs">
            {freeThreshold > 0 && deliveryFee > 0
              ? `Ստանդարտ առաքում՝ ${formatDram(deliveryFee)}։ `
              : 'Անվճար առաքում։ '}
            Վճարում՝ կանխիկ, Idram կամ Telcell։
          </p>
        </div>
      </div>

      {districts.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#253D4E]">
            <MapPin className="h-4 w-4 shrink-0 text-[#18754B]" />
            <span>Առաքման հասանելի գոտիներ</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {districts.map((item) => (
              <span
                key={item}
                className="rounded-full border border-[#DCEEE4] bg-[#F5FAF7] px-2.5 py-1 text-xs font-semibold text-[#18754B]"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      )}

      {(hours || phone) && (
        <div className="flex items-center gap-2 text-xs text-[#59656E]">
          <Clock className="h-4 w-4 shrink-0 text-[#18754B]" />
          <span>
            {hours ? `Աշխատանքային ժամեր՝ ամեն օր ${hours}` : ''}
            {hours && phone ? ' · ' : ''}
            {phone && (
              <a
                href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                className="font-semibold text-[#18754B] transition-colors hover:text-[#18754B] hover:underline"
              >
                {phone}
              </a>
            )}
          </span>
        </div>
      )}
    </div>
  )
}
