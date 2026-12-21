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
      className="cv-auto-sm mt-10 border-t border-[#EBEBEB] bg-white py-8 sm:mt-14 sm:py-10"
    >
      <div className="container-pm grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {highlights.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.title}
              className="flex flex-col items-center px-3 text-center"
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#10B468]/40 text-[#10B468] sm:h-14 sm:w-14">
                <Icon className="h-5 w-5 stroke-[1.5] sm:h-6 sm:w-6" />
              </div>
              <h2 className="text-[13.5px] font-semibold text-[#1A2433]">{item.title}</h2>
              <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-[#8D9299]">{item.desc}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
})
