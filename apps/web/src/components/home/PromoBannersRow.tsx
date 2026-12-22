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
    <section aria-label="Հատուկ առաջարկներ" className="cv-auto-sm mt-8 sm:mt-10">
      <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
        <h2 className="section-heading">Հատուկ առաջարկներ</h2>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3">
      {banners.map((banner) => (
        <Link
          key={banner.id}
          to="/shop"
          search={{ category: banner.category }}
          className="group relative isolate flex min-h-[168px] flex-col justify-between overflow-hidden rounded-[10px] bg-[#14201A] p-4 shadow-[0_8px_24px_-14px_rgba(16,24,20,0.4)] [transform:translateZ(0)] transition-shadow duration-300 hover:shadow-[0_14px_30px_-14px_rgba(16,180,104,0.35)] min-[360px]:min-h-[175px] min-[360px]:p-5 sm:min-h-[196px] sm:p-6"
        >
          <img
            src={optimizeImageUrl(banner.image, IMAGE_WIDTHS.banner)}
            alt={banner.title}
            width={640}
            height={360}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0C1712]/88 via-[#0C1712]/50 to-transparent"
          />

          <div className="relative z-10 flex max-w-[82%] flex-1 flex-col justify-between min-[360px]:max-w-[74%] sm:max-w-[68%]">
            <h2 className="text-[15px] font-bold leading-snug text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)] sm:text-[17px]">
              {banner.title}
            </h2>
            <span className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-[8px] bg-white/15 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs transition-colors duration-200 group-hover:bg-[#16C270]">
              <span>{banner.ctaLabel}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </div>
        </Link>
      ))}
      </div>
    </section>
  )
})
