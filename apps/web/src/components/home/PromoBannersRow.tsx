import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import type { Category, PromoBannerItem } from '~/types/shop'
import { getPromoBannerSrcSet, IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { resolvePromoAccessibleLabel, resolvePromoBannerTarget } from '~/utils/promoTargets'

interface PromoBannersRowProps {
  banners: PromoBannerItem[]
  categories: Category[]
}

export const PromoBannersRow = memo(function PromoBannersRow({
  banners,
  categories,
}: PromoBannersRowProps) {
  if (banners.length === 0) return null
  return (
    <section aria-label="Հատուկ առաջարկներ" className="cv-auto-sm mt-8 sm:mt-10">
      <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
        <h2 className="section-heading">Հատուկ առաջարկներ</h2>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3">
        {banners.map((banner) => {
          const searchTarget = resolvePromoBannerTarget(banner, categories, true) ?? {
            category: banner.category,
          }
          const label = resolvePromoAccessibleLabel(banner, categories)

          return (
            <Link
              key={banner.id}
              to="/shop"
              search={searchTarget}
              className="group relative block aspect-[16/9] overflow-hidden rounded-[10px] bg-[#14201A] shadow-[0_8px_24px_-14px_rgba(16,24,20,0.4)] transition-shadow duration-300 hover:shadow-[0_14px_30px_-14px_rgba(16,180,104,0.35)]"
            >
              <img
                src={optimizeImageUrl(banner.image, IMAGE_WIDTHS.promoMobile)}
                srcSet={getPromoBannerSrcSet(banner.image)}
                sizes="(max-width: 767px) 94vw, 33vw"
                alt={label}
                width={640}
                height={360}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
              />
            </Link>
          )
        })}
      </div>
    </section>
  )
})
