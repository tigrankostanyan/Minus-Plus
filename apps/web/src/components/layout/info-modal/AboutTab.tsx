import { useEffect, useState } from 'react'
import { Clock, ShieldCheck, Truck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { fetchAboutSettings } from '~/services/productService'
import type { AboutInfo } from '~/types/shop'
import { formatDram } from '~/utils/format'

export function AboutTab() {
  const { about: ctxAbout, contact } = useStoreConfig()
  const [about, setAbout] = useState<AboutInfo | null>(ctxAbout ?? null)

  useEffect(() => {
    if (ctxAbout) {
      setAbout(ctxAbout)
      return
    }
    let cancelled = false
    void fetchAboutSettings().then((data) => {
      if (data && !cancelled) {
        setAbout(data)
      }
    })
    return () => {
      cancelled = true
    }
  }, [ctxAbout])

  const title = about?.title || contact?.companyName || '«Plus-Minus» Առցանց Սուպերմարկետ'
  const description = about?.description || ''
  const phone = contact?.phone || ''
  const hours = contact?.workingHours?.daily || ''
  const deliveryDuration =
    contact?.deliveryDuration?.trim() ||
    contact?.workingHours?.deliveryDuration?.trim() ||
    '35-50 րոպե'
  const district = contact?.defaultDeliveryDistrict || ''
  const freeThreshold = contact?.freeDeliveryThreshold ?? 0

  return (
    <div className="space-y-4 text-xs sm:text-sm text-[#4B5862]">
      <h3 className="text-lg font-extrabold text-[#253D4E]">{title}</h3>
      {description && <p className="leading-relaxed">{description}</p>}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#ECECEC] bg-[#F8FAF9] p-3.5">
          <div className="flex items-center gap-2 font-bold text-[#253D4E]">
            <Truck className="h-4 w-4 text-[#0E9F5A]" />
            <span>Արագ առաքում</span>
          </div>
          <p className="mt-1 text-xs">
            {district
              ? `${district}ում և հարակից համայնքներում ${deliveryDuration}-ում`
              : `Արագ առաքում ${deliveryDuration}-ում`}
            {freeThreshold > 0 ? `՝ անվճար ${formatDram(freeThreshold)}-ից սկսած` : ''}։
          </p>
        </div>
        <div className="rounded-2xl border border-[#ECECEC] bg-[#F8FAF9] p-3.5">
          <div className="flex items-center gap-2 font-bold text-[#253D4E]">
            <ShieldCheck className="h-4 w-4 text-[#0E9F5A]" />
            <span>Որակի երաշխիք</span>
          </div>
          <p className="mt-1 text-xs">Հեշտ վերադարձ կամ փոխանակում տեղում՝ առանց բարդությունների։</p>
        </div>
      </div>

      {(hours || phone) && (
        <div className="flex items-center gap-2 text-xs text-[#47525A]">
          <Clock className="h-4 w-4 shrink-0 text-[#0E9F5A]" />
          <span>
            {hours ? `Աշխատանքային ժամեր՝ ամեն օր ${hours}` : ''}
            {hours && phone ? ' · ' : ''}
            {phone && (
              <a
                href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                className="font-semibold text-[#0E9F5A] transition-colors hover:text-[#0E9F5A] hover:underline"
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
