import { useState } from 'react'
import { Camera, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { StatusPill } from '~/components/admin/AdminUi'
import { getHeroSlideImageUrl, getPromoBannerImageUrl } from '~/lib/media'
import type { AdminCategory, AdminHeroSlide, AdminPromoBanner } from '~/services/adminApi'

interface HeroVisualPreviewEditorProps {
  slides: AdminHeroSlide[]
  banners: AdminPromoBanner[]
  categories: AdminCategory[]
  togglingKey: string | null
  onEditSlide: (slide: AdminHeroSlide) => void
  onAddSlide: () => void
  onToggleSlideActive: (slide: AdminHeroSlide) => void
  onDeleteSlide: (slide: AdminHeroSlide) => void
  onEditBanner: (banner: AdminPromoBanner) => void
  onToggleBannerActive?: (banner: AdminPromoBanner) => void
}

export function HeroVisualPreviewEditor({
  slides,
  banners,
  categories,
  togglingKey,
  onEditSlide,
  onAddSlide,
  onToggleSlideActive,
  onDeleteSlide,
  onEditBanner,
  onToggleBannerActive,
}: HeroVisualPreviewEditorProps) {
  const [activeIndex, setActiveIndex] = useState(0)

  const safeIndex = slides.length > 0 ? Math.min(activeIndex, slides.length - 1) : 0
  const currentSlide = slides[safeIndex] ?? null
  const sidePromos = banners
    .filter((b) => (b.placement ?? 'promo_row') === 'hero_side')
    .slice(0, 2)
  const hasSidePromos = sidePromos.length > 0

  const resolveCategoryLabel = (slug?: string) => {
    if (!slug) return 'Բոլոր ապրանքները (Խանութ)'
    return categories.find((c) => c.slug === slug)?.name || slug
  }

  const stepSlide = (delta: -1 | 1) => {
    if (slides.length <= 1) return
    setActiveIndex((prev) => (prev + delta + slides.length) % slides.length)
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#45505E]">
          Գլխավոր էջի տեսքը
        </h3>
        <p className="mt-0.5 text-[11px] text-[#8D9299]">
          Սեղմեք նկարի վրա՝ փոխելու, զում անելու և տեղաշարժելու համար։
        </p>
      </div>

      {/* Exact Homepage Hero Grid */}
      <div className={`grid grid-cols-1 gap-4 ${hasSidePromos ? 'lg:grid-cols-12 lg:gap-5' : ''}`}>
        {/* Left: Hero Slider */}
        <div className={hasSidePromos ? 'min-w-0 space-y-2.5 lg:col-span-8' : 'min-w-0 space-y-2.5'}>
          {currentSlide ? (
            <>
              <div className="group/hero relative aspect-[2.2/1] w-full overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#14201A]">
                <img
                  src={getHeroSlideImageUrl(currentSlide.files, 'large') || currentSlide.image}
                  alt={resolveCategoryLabel(currentSlide.category)}
                  className="h-full w-full object-cover object-center transition-transform duration-300 group-hover/hero:scale-[1.01]"
                />

                {/* Hover Camera Edit Overlay */}
                <button
                  type="button"
                  onClick={() => onEditSlide(currentSlide)}
                  className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-black/0 transition-colors duration-200 group-hover/hero:bg-black/30 active:scale-100"
                >
                  <span className="flex scale-95 items-center gap-2 rounded-lg bg-white/95 px-4 py-2 text-xs font-bold text-[#1A2433] opacity-0 shadow-lg backdrop-blur-xs transition-all duration-200 group-hover/hero:scale-100 group-hover/hero:opacity-100">
                    <Camera className="h-4 w-4 text-[#10B468]" />
                    <span>Խմբագրել նկարը</span>
                  </span>
                </button>

                {/* Slider Prev / Next Arrows */}
                {slides.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Նախորդ սլայդը"
                      onClick={(e) => {
                        e.stopPropagation()
                        stepSlide(-1)
                      }}
                      className="absolute left-2.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-white/75 text-[#1A2433] opacity-85 shadow-xs backdrop-blur-xs transition-all hover:scale-105 hover:bg-white hover:opacity-100"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Հաջորդ սլայդը"
                      onClick={(e) => {
                        e.stopPropagation()
                        stepSlide(1)
                      }}
                      className="absolute right-2.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-white/75 text-[#1A2433] opacity-85 shadow-xs backdrop-blur-xs transition-all hover:scale-105 hover:bg-white hover:opacity-100"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>

                    {/* Dots */}
                    <div className="absolute inset-x-0 bottom-3 z-20 flex justify-center gap-1.5">
                      {slides.map((s, idx) => (
                        <button
                          key={s.dbId}
                          type="button"
                          aria-label={`Սլայդ ${idx + 1}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            setActiveIndex(idx)
                          }}
                          className="flex h-4 w-4 items-center justify-center rounded-full"
                        >
                          <span
                            className={`h-2 w-2 rounded-full transition-colors ${
                              idx === safeIndex
                                ? 'bg-[#1FD37F] ring-2 ring-white/60'
                                : 'bg-white/75 hover:bg-white'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Clean Control Bar Below Slide */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-md bg-white px-2 py-0.5 font-bold text-[#1A2433] border border-[#E5E7EB]">
                    {safeIndex + 1} / {slides.length}
                  </span>
                  <span className="font-semibold text-[#45505E]">
                    {resolveCategoryLabel(currentSlide.category)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={togglingKey === `slide-${currentSlide.dbId}`}
                    onClick={() => onToggleSlideActive(currentSlide)}
                    className="disabled:opacity-60"
                  >
                    <StatusPill tone={currentSlide.isActive ? 'emerald' : 'amber'}>
                      {currentSlide.isActive ? 'Ակտիվ' : 'Անջատված'}
                    </StatusPill>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditSlide(currentSlide)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#0E9F5A] transition-colors hover:border-[#A8EDCC] hover:bg-[#F3FDF8]"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Խմբագրել</span>
                  </button>
                  <button
                    type="button"
                    title="Ջնջել սլայդը"
                    onClick={() => onDeleteSlide(currentSlide)}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#8D9299] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={onAddSlide}
              className="flex aspect-[2/1] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A]"
            >
              <Plus className="h-7 w-7" />
              <span className="text-xs font-bold">Ավելացնել առաջին գլխավոր սլայդը</span>
            </button>
          )}
        </div>

        {/* Right: 2 Side Promo Banners */}
        {hasSidePromos && (
          <div className="flex min-w-0 flex-col gap-3 lg:col-span-4">
            {sidePromos.map((banner, idx) => {
              const img = getPromoBannerImageUrl(banner.files, 'large') || banner.image
              const catLabel = resolveCategoryLabel(banner.category)
              return (
                <div key={banner.dbId} className="space-y-1.5">
                  <div className="group/side relative aspect-[2.2/1] w-full overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#14201A]">
                    <img
                      src={img}
                      alt={catLabel}
                      className={`h-full w-full object-cover object-center transition-transform duration-300 group-hover/side:scale-[1.02] ${
                        banner.isActive ? '' : 'opacity-60 grayscale-[30%]'
                      }`}
                    />

                    {onToggleBannerActive && (
                      <div className="absolute right-2 top-2 z-20">
                        <button
                          type="button"
                          disabled={togglingKey === `banner-${banner.dbId}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            onToggleBannerActive(banner)
                          }}
                          className="disabled:opacity-60"
                        >
                          <StatusPill tone={banner.isActive ? 'emerald' : 'amber'}>
                            {banner.isActive ? 'Ակտիվ' : 'Անջատված'}
                          </StatusPill>
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onEditBanner(banner)}
                      className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-black/0 transition-colors duration-200 group-hover/side:bg-black/35 active:scale-100"
                    >
                      <span className="flex scale-95 items-center gap-1.5 rounded-lg bg-white/95 px-3.5 py-2 text-xs font-bold text-[#1A2433] opacity-0 shadow-lg backdrop-blur-xs transition-all duration-200 group-hover/side:scale-100 group-hover/side:opacity-100">
                        <Camera className="h-3.5 w-3.5 text-[#10B468]" />
                        <span>Փոխել / կտրել</span>
                      </span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between px-1 text-[11px]">
                    <span className="truncate font-semibold text-[#45505E]">
                      {idx === 0 ? 'Վերև' : 'Ներքև'} · {catLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditBanner(banner)}
                      className="shrink-0 font-semibold text-[#0E9F5A] hover:underline"
                    >
                      Խմբագրել
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Quick Slide Strip for fast jumping */}
      {slides.length > 1 && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 pt-1">
          {slides.map((s, idx) => {
            const thumb = getHeroSlideImageUrl(s.files, 'large') || s.image
            const isSelected = idx === safeIndex
            return (
              <button
                key={s.dbId}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`group/thumb relative h-14 w-28 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                  isSelected
                    ? 'border-[#10B468] ring-2 ring-[#10B468]/25'
                    : 'border-[#E5E7EB] opacity-75 hover:opacity-100'
                }`}
              >
                <img
                  src={thumb}
                  alt={`Սլայդ ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                {!s.isActive && (
                  <span className="absolute inset-x-0 bottom-0 bg-amber-500/90 py-0.5 text-center text-[9px] font-bold text-white">
                    Անջատված
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
