import type { ChangeEvent, RefObject } from 'react'
import { ImagePlus, Loader2, Trash2 } from 'lucide-react'
import type { SiteImageSlot } from '~/lib/media'
import type { SiteImagesMap } from '~/types/shop'

const MANAGED_SITE_IMAGES: Array<{
  slot: SiteImageSlot
  key: keyof SiteImagesMap
  label: string
  hint: string
}> = [
  {
    slot: 'delivery_van_img',
    key: 'deliveryVan',
    label: 'Առաքման էջի գլխավոր նկար',
    hint: 'Ցուցադրվում է «Առաքում» էջի վերին հատվածում։',
  },
  {
    slot: 'delivery_promo_img',
    key: 'deliveryPromo',
    label: 'Առաքման էջի պրոմո նկար',
    hint: 'Ցուցադրվում է «Առաքում» էջի պրոմո բաժնում։',
  },
  {
    slot: 'shop_banner_img',
    key: 'shopBanner',
    label: 'Խանութի բաններ՝ համակարգչային',
    hint: 'Ցուցադրվում է խանութի էջում մեծ էկրաններին։',
  },
  {
    slot: 'shop_banner_mobile_img',
    key: 'shopBannerMobile',
    label: 'Խանութի բաններ՝ բջջային',
    hint: 'Ցուցադրվում է խանութի էջում բջջային էկրաններին։',
  },
]

interface SiteMediaSectionProps {
  siteLogoUrl: string | null
  logoFailed: boolean
  onLogoError: () => void
  logoInputRef: RefObject<HTMLInputElement | null>
  uploadingLogo: boolean
  hasCustomLogoFile: boolean
  onLogoFileChange: (e: ChangeEvent<HTMLInputElement>) => Promise<void>
  onDeleteLogo: () => Promise<void>
  siteImages: SiteImagesMap | null
  customImageSlots: Set<SiteImageSlot>
  uploadingSlot: SiteImageSlot | null
  onSiteImageFileChange: (
    slot: SiteImageSlot,
    e: ChangeEvent<HTMLInputElement>,
  ) => Promise<void>
  onDeleteSiteImage: (slot: SiteImageSlot) => Promise<void>
}

export function SiteMediaSection({
  siteLogoUrl,
  logoFailed,
  onLogoError,
  logoInputRef,
  uploadingLogo,
  hasCustomLogoFile,
  onLogoFileChange,
  onDeleteLogo,
  siteImages,
  customImageSlots,
  uploadingSlot,
  onSiteImageFileChange,
  onDeleteSiteImage,
}: SiteMediaSectionProps) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-32 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white p-2">
            {!logoFailed && siteLogoUrl ? (
              <img
                src={siteLogoUrl}
                alt="Կայքի լոգո"
                onError={onLogoError}
                className="max-h-full w-auto object-contain select-none"
              />
            ) : (
              <span className="select-none text-sm font-extrabold tracking-[-0.03em] text-[#0E9F5A]">
                Plus-Minus
              </span>
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#1A2433]">Կայքի լոգո</h3>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Պահվում է բազայում և ցուցադրվում կայքի գլխամասում, ֆուտերում և ադմին պանելում։
              Թույլատրելի ձևաչափեր՝ PNG, WebP, JPG, GIF (մինչև 10 ՄԲ)։
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(e) => void onLogoFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingLogo}
            onClick={() => logoInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-4 py-2 text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1] disabled:opacity-60"
          >
            {uploadingLogo ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" />
            )}
            <span>{uploadingLogo ? 'Վերբեռնվում է...' : 'Փոխել լոգոն'}</span>
          </button>

          {hasCustomLogoFile && (
            <button
              type="button"
              disabled={uploadingLogo}
              onClick={() => void onDeleteLogo()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Հեռացնել</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
        <div>
          <h3 className="text-sm font-bold text-[#1A2433]">Կայքի նկարներ (բեքենդից)</h3>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Բոլոր նկարները պահվում և սպասարկվում են սերվերից։ Կարող եք փոխարինել կամ վերականգնել
            յուրաքանչյուրը (PNG, WebP, JPG, GIF)։
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {MANAGED_SITE_IMAGES.map((item) => {
            const imgUrl = siteImages?.[item.key] || null
            const isBusy = uploadingSlot === item.slot
            const hasCustom = customImageSlots.has(item.slot)
            return (
              <div
                key={item.slot}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-white p-3.5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F8FAF9] p-1">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={item.label}
                        className="max-h-full max-w-full object-contain select-none"
                      />
                    ) : (
                      <span className="text-[10px] text-[#9CA3AF]">—</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#1A2433]">{item.label}</p>
                    <p className="mt-0.5 text-[11px] text-[#6B7280]">{item.hint}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3 py-1.5 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1] ${
                      isBusy ? 'pointer-events-none opacity-60' : ''
                    }`}
                  >
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      disabled={Boolean(uploadingSlot)}
                      onChange={(e) => void onSiteImageFileChange(item.slot, e)}
                      className="hidden"
                    />
                    {isBusy ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <ImagePlus className="h-3 w-3" />
                    )}
                    <span>{isBusy ? 'Վերբեռնում...' : 'Փոխել'}</span>
                  </label>
                  {hasCustom && (
                    <button
                      type="button"
                      disabled={Boolean(uploadingSlot)}
                      onClick={() => void onDeleteSiteImage(item.slot)}
                      aria-label={`Վերականգնել ${item.label}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
