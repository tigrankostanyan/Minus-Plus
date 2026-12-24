import { Link } from '@tanstack/react-router'
import { Clock, Package, ShieldCheck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { getCategoryImageUrl, getSubcategoryImageUrl } from '~/lib/media'
import type { Category, Subcategory } from '~/types/shop'
import { getDeliveryFeePerKm, getFreeDeliveryMaxKm } from '~/utils/deliveryDistance'
import { formatDram } from '~/utils/format'

interface ShopCategoryHeroProps {
  activeCategory?: Category
  activeSubcategory?: Subcategory
  heading: string
  totalCount: number
}

export function ShopCategoryHero({
  activeCategory,
  activeSubcategory,
  heading,
  totalCount,
}: ShopCategoryHeroProps) {
  const { contact, siteImages } = useStoreConfig()
  const freeThreshold = Math.max(0, Number(contact?.freeDeliveryThreshold ?? 0))
  const feePerKm = getDeliveryFeePerKm(contact)
  const freeMaxKm = getFreeDeliveryMaxKm(contact)
  const deliveryDuration =
    contact?.deliveryDuration?.trim() ||
    contact?.workingHours?.deliveryDuration?.trim() ||
    '35-50 րոպե'
  const activePhoto =
    (activeSubcategory
      ? getSubcategoryImageUrl(activeSubcategory.files, 'small') ||
        getSubcategoryImageUrl(activeSubcategory.files, 'large')
      : null) ||
    (activeCategory
      ? getCategoryImageUrl(activeCategory.files, 'small') ||
        getCategoryImageUrl(activeCategory.files, 'large')
      : undefined)
  const activeIsCutout = Boolean(activePhoto && /\.(jpe?g)$/i.test(activePhoto))

  return (
    <>
      <Link
        to="/shop"
        search={{ tab: 'deals' }}
        className="group relative block h-[135px] overflow-hidden rounded-[10px] border border-[#EAECEE] bg-[#F5F4EF] sm:h-[165px] md:h-[190px]"
      >
        <picture>
          <source media="(min-width: 768px)" srcSet={siteImages.shopBanner} />
          <img
            src={siteImages.shopBannerMobile}
            alt="Շաբաթվա լավագույն առաջարկները"
            width={640}
            height={360}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="h-full w-full object-cover object-right transition-transform duration-500 ease-out group-hover:scale-[1.02]"
          />
        </picture>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-4/5 bg-gradient-to-r from-[#F7F6F2]/92 via-[#F7F6F2]/45 to-transparent sm:w-3/5" />
        <div className="absolute inset-y-0 left-0 flex max-w-[84%] flex-col justify-center px-4 min-[360px]:max-w-[76%] min-[360px]:px-5 sm:max-w-[55%] sm:px-8 md:px-10">
          <span className="inline-flex w-fit items-center rounded-[8px] bg-[#0E9F5A]/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0E9F5A] sm:text-[11px]">
            Ակցիա և զեղչեր
          </span>
          <h2 className="mt-1.5 text-base font-extrabold leading-tight text-[#1A2433] min-[360px]:text-lg sm:text-2xl md:text-[26px]">
            Շաբաթվա լավագույն առաջարկները
          </h2>
          <p className="mt-1 hidden text-xs text-[#4B5563] sm:block md:text-sm">
            Թարմ մթերքներ և հատուկ զեղչեր՝ արագ առաքումով
          </p>
        </div>
      </Link>

      <div className="flex flex-col justify-between gap-4 rounded-[10px] border border-[#EAECEE] bg-white p-4 sm:flex-row sm:items-center sm:px-6 sm:py-4">
        <div className="flex items-center gap-3.5">
          {activePhoto ? (
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-[#F3F5F8] ${
                activeIsCutout ? 'p-1' : ''
              }`}
            >
              <img
                src={activePhoto}
                alt={activeCategory?.name ?? heading}
                width={48}
                height={48}
                className={`h-full w-full ${
                  activeIsCutout ? 'object-contain mix-blend-multiply' : 'object-cover'
                }`}
              />
            </div>
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] bg-[#ECF9F2] text-[#0E9F5A]">
              <Package className="h-6 w-6" />
            </div>
          )}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#1A2433] sm:text-2xl">
              {heading}
            </h1>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              {activeSubcategory
                ? `${activeCategory?.name ?? ''} · ${totalCount} ապրանք`
                : 'Թարմ տեսականի ամեն օր · Plus-Minus սուպերմարկետ'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 min-[380px]:grid-cols-3 sm:flex sm:items-center sm:gap-2.5">
          <div className="rounded-[8px] bg-[#F6F7F9] px-2.5 py-2 text-center min-[380px]:px-3 sm:text-left">
            <div className="text-xs font-extrabold tabular-nums text-[#1A2433] sm:text-sm">
              {totalCount}
            </div>
            <div className="text-[10px] text-[#6B7280] sm:text-[11px]">ապրանք բաժնում</div>
          </div>
          <div className="rounded-[8px] bg-[#F6F7F9] px-2.5 py-2 text-center min-[380px]:px-3 sm:text-left">
            <div className="flex items-center justify-center gap-1 text-xs font-extrabold text-[#0E9F5A] sm:justify-start sm:text-sm">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>{deliveryDuration}</span>
            </div>
            <div className="text-[10px] text-[#6B7280] sm:text-[11px]">արագ առաքում</div>
          </div>
          <div className="col-span-2 rounded-[8px] bg-[#F6F7F9] px-2.5 py-2 text-center min-[380px]:col-span-1 min-[380px]:px-3 sm:text-left">
            <div className="flex items-center justify-center gap-1 text-xs font-extrabold text-[#1A2433] sm:justify-start sm:text-sm">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0E9F5A]" />
              <span className="whitespace-nowrap">
                {freeThreshold > 0
                  ? `${formatDram(freeThreshold)}+${freeMaxKm ? ` (${freeMaxKm} կմ)` : ''}`
                  : `${formatDram(feePerKm)}/կմ`}
              </span>
            </div>
            <div className="text-[10px] text-[#6B7280] sm:text-[11px]">
              {freeThreshold > 0 ? 'անվճար առաքում' : 'առաքում ըստ կմ-ի'}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
