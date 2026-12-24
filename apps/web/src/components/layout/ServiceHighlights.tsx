import { memo } from 'react'
import { BadgePercent, Leaf, RefreshCw, Truck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { getDeliveryFeePerKm, getFreeDeliveryMaxKm } from '~/utils/deliveryDistance'
import { formatDram, freeDeliveryText } from '~/utils/format'

export const ServiceHighlights = memo(function ServiceHighlights() {
  const { contact } = useStoreConfig()
  const feePerKm = getDeliveryFeePerKm(contact)
  const freeThreshold = Math.max(0, Number(contact?.freeDeliveryThreshold ?? 0))
  const freeMaxKm = getFreeDeliveryMaxKm(contact)

  const deliveryDesc =
    freeThreshold > 0
      ? `${freeDeliveryText(freeThreshold)}${freeMaxKm ? ` (մինչև ${freeMaxKm} կմ)` : ''}`
      : `Առաքում ըստ կմ-ի՝ ${formatDram(feePerKm)}/կմ (մինչև ${contact?.maxDeliveryDistanceKm ?? 300} կմ)`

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
      className="cv-auto-sm mt-14 border-t border-[#E2F2E9] bg-gradient-to-b from-[#F4FBF7] via-[#EEF9F3] to-[#F6F8F9] py-10 [overflow-anchor:none] sm:mt-20 sm:py-12"
    >
      <div className="container-pm grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {highlights.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.title}
              className="group flex flex-col items-center rounded-[10px] border border-[#E4EFE9] bg-white px-5 py-6 text-center shadow-[0_6px_18px_-12px_rgba(26,36,51,0.12)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#1FD37F]/60 hover:shadow-[0_12px_24px_-12px_rgba(16,180,104,0.22)]"
            >
              <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#22DA84] to-[#10B468] text-white shadow-[0_6px_14px_-4px_rgba(16,180,104,0.35)] sm:h-13 sm:w-13">
                <Icon className="h-5 w-5 stroke-[1.9] sm:h-6 sm:w-6" />
              </div>
              <h2 className="text-[14px] font-bold text-[#1A2433]">{item.title}</h2>
              <p className="mt-1.5 max-w-[240px] text-xs leading-relaxed text-[#6B7280]">{item.desc}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
})
