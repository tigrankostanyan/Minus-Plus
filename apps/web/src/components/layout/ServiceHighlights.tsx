import { memo } from 'react'
import { BadgePercent, Leaf, RefreshCw, Truck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { formatDram } from '~/utils/format'

export const ServiceHighlights = memo(function ServiceHighlights() {
  const { contact } = useStoreConfig()
  const freeThreshold =
    typeof contact?.freeDeliveryThreshold === 'number'
      ? contact.freeDeliveryThreshold
      : 10000

  const deliveryDesc =
    freeThreshold === 0
      ? 'Անվճար առաքում բոլոր պատվերների դեպքում'
      : `Անվճար առաքում ${formatDram(freeThreshold)}-ից բարձր պատվերների դեպքում`

  const highlights = [
    {
      icon: Truck,
      title: 'Արագ և հուսալի առաքում',
      desc: deliveryDesc,
    },
    {
      icon: BadgePercent,
      title: 'Լավագույն գներ և ակցիաներ',
      desc: 'Ամենօրյա զեղչեր և շահավետ առաջարկներ սիրված մթերքների վրա',
    },
    {
      icon: Leaf,
      title: '100% Թարմ տեսականի',
      desc: 'Որակի խիստ վերահսկողություն հայկական ֆերմաներից ու արտադրողներից',
    },
    {
      icon: RefreshCw,
      title: 'Հեշտ վերադարձ և փոխանակում',
      desc: 'Ապրանքի որակի հետ կապված հարցերի արագ լուծում տեղում',
    },
  ]

  return (
    <section
      aria-label="Մեր առավելությունները"
      className="cv-auto-sm mt-10 border-t border-[#ECECEC] bg-[#F8FAF9] py-6 sm:mt-12 sm:py-8"
    >
      <div className="container-pm grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {highlights.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.title}
              className="flex items-center gap-3 rounded-2xl border border-[#ECECEC] bg-white p-3.5 shadow-xs transition-colors hover:border-[#BCE3C9] sm:gap-4 sm:p-5"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DEF9EC] text-[#0E9F5A] sm:h-12 sm:w-12">
                <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#253D4E]">{item.title}</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-[#47525A]">{item.desc}</p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
})
