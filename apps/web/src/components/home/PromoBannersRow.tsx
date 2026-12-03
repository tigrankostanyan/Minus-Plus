import { memo } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import type { PromoBannerItem } from '~/types/shop'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

interface PromoBannersRowProps {
  banners: PromoBannerItem[]
}

export const PromoBannersRow = memo(function PromoBannersRow({ banners }: PromoBannersRowProps) {
  if (banners.length === 0) return null
  return (
    <section className="cv-auto-sm mt-8 grid grid-cols-1 gap-4 sm:mt-10 sm:gap-5 md:grid-cols-3">
      {banners.map((banner) => (
        <div
          key={banner.id}
          className="group relative flex flex-row items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#ECECEC] p-3.5 transition-colors hover:border-[#BCE3C9] sm:p-4 md:flex-col md:items-stretch md:justify-between md:p-5 2xl:min-h-48 2xl:flex-row 2xl:items-center 2xl:p-6"
          style={{ backgroundColor: banner.bgColor }}
        >
          <div className="relative z-10 flex min-w-0 flex-1 flex-col items-start">
            <h2 className="text-sm font-extrabold leading-snug text-[#253D4E] min-[360px]:text-[15px] sm:text-base">
              {banner.title}
            </h2>
            <Link
              to="/shop"
              search={{ category: banner.category }}
              className="btn-primary mt-3 w-fit whitespace-nowrap px-3.5 py-2 text-xs sm:mt-3.5"
            >
              <span>{banner.ctaLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <img
            src={optimizeImageUrl(banner.image, IMAGE_WIDTHS.banner)}
            alt={banner.title}
            width={320}
            height={160}
            loading="lazy"
            decoding="async"
            className="h-20 w-20 shrink-0 rounded-2xl object-cover shadow-md transition-transform duration-300 group-hover:scale-105 min-[380px]:h-24 min-[380px]:w-24 sm:h-28 sm:w-28 md:mt-1 md:h-32 md:w-full 2xl:mt-0 2xl:h-28 2xl:w-28"
          />
        </div>
      ))}
    </section>
  )
})
