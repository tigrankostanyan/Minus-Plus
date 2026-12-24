import { useEffect, useState } from 'react'
import { Clock, ShoppingBag, Truck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { fetchAboutSettings } from '~/services/productService'
import type { AboutInfo } from '~/types/shop'
import { freeDeliveryText } from '~/utils/format'

const DEFAULT_ABOUT_PARAGRAPHS = [
  'PlusMinus.am-ը ժամանակակից օնլայն առևտրային հարթակ է, որը ստեղծվել է մեկ պարզ նպատակով՝ դարձնել առօրյա գնումներն առավել մատչելի, արագ և հարմարավետ։',
  'Մեզ մոտ դուք կգտնեք առաջին անհրաժեշտության ապրանքների լայն տեսականի՝ շուկայականից զգալիորեն ցածր գներով։',
]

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

  const title = about?.title || contact?.companyName || 'Մեր մասին — PlusMinus.am'
  const dbParagraphs = (about?.description || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
  const paragraphs = dbParagraphs.length > 0 ? dbParagraphs : DEFAULT_ABOUT_PARAGRAPHS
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
      <div className="space-y-2 leading-relaxed">
        {paragraphs.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}
      </div>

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
            {freeThreshold > 0 ? `։ ${freeDeliveryText(freeThreshold)}` : ''}։
          </p>
        </div>
        <div className="rounded-2xl border border-[#ECECEC] bg-[#F8FAF9] p-3.5">
          <div className="flex items-center gap-2 font-bold text-[#253D4E]">
            <ShoppingBag className="h-4 w-4 text-[#0E9F5A]" />
            <span>Click & Collect</span>
          </div>
          <p className="mt-1 text-xs">
            Պատվիրեք օնլայն և առանց սպասելու վերցրեք պատրաստի փաթեթը մեր խանութից։
          </p>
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
