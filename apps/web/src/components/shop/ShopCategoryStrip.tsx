import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Clock, Package, ShieldCheck } from 'lucide-react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { getCategoryImageUrl } from '~/lib/media'
import type { Category, Subcategory } from '~/types/shop'
import { formatDram } from '~/utils/format'

interface ShopCategoryStripProps {
  categories: Category[]
  activeCategory?: Category
  activeSubcategory?: Subcategory
  activeSubcategorySlug?: string
  heading: string
  totalCount: number
}

export const ShopCategoryStrip = memo(function ShopCategoryStrip({
  categories,
  activeCategory,
  activeSubcategory,
  activeSubcategorySlug,
  heading,
  totalCount,
}: ShopCategoryStripProps) {
  const { contact } = useStoreConfig()
  const freeThreshold = contact?.freeDeliveryThreshold ?? 10000
  const deliveryDuration =
    contact?.deliveryDuration?.trim() ||
    contact?.workingHours?.deliveryDuration?.trim() ||
    '35-50 րոպե'
  const activePhoto = activeCategory
    ? getCategoryImageUrl(activeCategory.files, 'small') ||
      getCategoryImageUrl(activeCategory.files, 'large')
    : undefined
  const activeIsCutout = Boolean(activePhoto && /\.(jpe?g)$/i.test(activePhoto))

  const stripRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollButtons = useCallback(() => {
    const el = stripRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 4)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    updateScrollButtons()
    const el = stripRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateScrollButtons)
    observer.observe(el)
    return () => observer.disconnect()
  }, [categories.length, updateScrollButtons])

  const scrollStrip = (direction: -1 | 1) => {
    const el = stripRef.current
    if (!el) return
    el.scrollBy({ left: direction * 320, behavior: 'smooth' })
  }

  const activeParentSub = activeCategory?.subcategories.find(
    (s) =>
      s.slug === activeSubcategorySlug ||
      s.subcategories?.some((c) => c.slug === activeSubcategorySlug),
  )
  const childSubs = activeParentSub?.subcategories ?? []

  return (
    <div className="mb-6 space-y-4">
      <Link
        to="/shop"
        search={{ tab: 'deals' }}
        className="group relative block h-[135px] overflow-hidden rounded-[10px] border border-[#EAECEE] bg-[#F5F4EF] sm:h-[165px] md:h-[190px]"
      >
        <picture>
          <source media="(min-width: 768px)" srcSet="/hero-banners/shop-banner.webp" />
          <img
            src="/hero-banners/shop-banner-mobile.webp"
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
            Թարմ օրգանական մթերքներ և հատուկ զեղչեր՝ արագ առաքումով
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
              <span className="whitespace-nowrap">{freeThreshold > 0 ? `${formatDram(freeThreshold)} և ավելի` : 'Անվճար'}</span>
            </div>
            <div className="text-[10px] text-[#6B7280] sm:text-[11px]">անվճար առաքում</div>
          </div>
        </div>
      </div>

      <div className="relative">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollStrip(-1)}
            aria-label="Նախորդ բաժինները"
            className="absolute left-0 top-[34px] z-10 hidden h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-white/95 text-[#1A2433] shadow-sm backdrop-blur-xs transition-colors hover:border-[#0E9F5A] hover:text-[#0E9F5A] sm:flex sm:top-[38px]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <div
          ref={stripRef}
          onScroll={updateScrollButtons}
          className="mx-auto flex w-fit max-w-full items-start gap-2.5 overflow-x-auto px-1 pb-1 pt-1.5 sm:gap-3.5"
        >
          {categories.map((cat) => {
            const isActive = activeCategory?.slug === cat.slug
            const photo =
              getCategoryImageUrl(cat.files, 'small') ||
              getCategoryImageUrl(cat.files, 'large')
            const isCutout = Boolean(photo && /\.(jpe?g)$/i.test(photo))

            return (
              <Link
                key={cat.slug}
                to="/shop"
                resetScroll={false}
                search={(prev) => ({
                  sort: prev.sort,
                  maxPrice: prev.maxPrice,
                  tags: prev.tags,
                  category: isActive ? undefined : cat.slug,
                })}
                className="group flex w-[82px] shrink-0 flex-col items-center sm:w-[92px]"
              >
                <div
                  className={`flex h-[82px] w-[82px] items-center justify-center overflow-hidden rounded-[10px] transition-all sm:h-[92px] sm:w-[92px] ${
                    isCutout ? 'p-2' : ''
                  } ${
                    isActive
                      ? 'border-2 border-[#0E9F5A] bg-[#ECF9F2]'
                      : 'border border-transparent bg-[#EEF2F6] group-hover:bg-[#E4E9F0]'
                  }`}
                >
                  {photo ? (
                    <img
                      src={photo}
                      alt={cat.name}
                      width={92}
                      height={92}
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full transition-transform duration-200 group-hover:scale-105 ${
                        isCutout ? 'object-contain mix-blend-multiply' : 'object-cover'
                      }`}
                    />
                  ) : (
                    <Package className="h-8 w-8 text-[#0E9F5A]" />
                  )}
                </div>
                <span
                  className={`mt-1.5 line-clamp-2 text-center text-xs leading-tight sm:text-[13px] ${
                    isActive
                      ? 'font-bold text-[#0E9F5A]'
                      : 'font-medium text-[#1A2433] group-hover:text-[#0E9F5A]'
                  }`}
                >
                  {cat.name}
                </span>
              </Link>
            )
          })}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollStrip(1)}
            aria-label="Հաջորդ բաժինները"
            className="absolute right-0 top-[34px] z-10 hidden h-8 w-8 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-white/95 text-[#1A2433] shadow-sm backdrop-blur-xs transition-colors hover:border-[#0E9F5A] hover:text-[#0E9F5A] sm:flex sm:top-[38px]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      {activeCategory && activeCategory.subcategories.length > 0 && (
        <div className="space-y-2">
          <div className="relative">
            <div className="mx-auto flex w-fit max-w-full items-center gap-2 overflow-x-auto px-1 pb-1 pr-6 sm:pr-1">
              <Link
                to="/shop"
                resetScroll={false}
                search={(prev) => ({
                  sort: prev.sort,
                  maxPrice: prev.maxPrice,
                  tags: prev.tags,
                  category: activeCategory.slug,
                })}
                className={`shrink-0 whitespace-nowrap rounded-[8px] border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 ${
                  !activeSubcategorySlug
                    ? 'pm-btn-gradient border-transparent text-white'
                    : 'border-[#E5E7EB] bg-white text-[#374151] hover:border-[#10B468] hover:text-[#10B468]'
                }`}
              >
                Բոլորը ({activeCategory.itemCount})
              </Link>
              {activeCategory.subcategories.map((sub) => {
                const isSelected = activeParentSub?.slug === sub.slug
                return (
                  <Link
                    key={sub.slug}
                    to="/shop"
                    resetScroll={false}
                    search={(prev) => ({
                      sort: prev.sort,
                      maxPrice: prev.maxPrice,
                      tags: prev.tags,
                      category: activeCategory.slug,
                      subcategory: sub.slug,
                    })}
                    className={`shrink-0 whitespace-nowrap rounded-[8px] border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:px-4 ${
                      isSelected
                        ? 'pm-btn-gradient border-transparent text-white'
                        : 'border-[#E5E7EB] bg-white text-[#374151] hover:border-[#10B468] hover:text-[#10B468]'
                    }`}
                  >
                    {sub.name}
                    <span className={`ml-1 ${isSelected ? 'text-white/80' : 'text-[#9CA3AF]'}`}>
                      {sub.itemCount}
                    </span>
                  </Link>
                )
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent sm:hidden"
            />
          </div>

          {childSubs.length > 0 && activeParentSub && (
            <div className="relative">
              <div className="mx-auto flex w-fit max-w-full items-center gap-1.5 overflow-x-auto px-1 pb-1 pr-6 sm:pr-1">
                {childSubs.map((child) => (
                  <Link
                    key={child.slug}
                    to="/shop"
                    resetScroll={false}
                    search={(prev) => ({
                      sort: prev.sort,
                      maxPrice: prev.maxPrice,
                      tags: prev.tags,
                      category: activeCategory.slug,
                      subcategory: child.slug,
                    })}
                    className={`shrink-0 whitespace-nowrap rounded-[8px] border px-3 py-1 text-[11.5px] font-medium transition-colors ${
                      activeSubcategorySlug === child.slug
                        ? 'border-[#0E9F5A] bg-[#ECF9F2] font-semibold text-[#0E9F5A]'
                        : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#D1D5DB]'
                    }`}
                  >
                    {child.name} ({child.itemCount})
                  </Link>
                ))}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent sm:hidden"
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
})
