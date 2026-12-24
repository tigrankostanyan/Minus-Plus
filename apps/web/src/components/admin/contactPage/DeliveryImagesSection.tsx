import type { ChangeEvent } from 'react'
import { ExternalLink, ImagePlus, Loader2, RotateCcw } from 'lucide-react'
import type { SiteImageSlot } from '~/lib/media'
import type { SiteImagesMap } from '~/types/shop'

const DELIVERY_PAGE_IMAGES: Array<{
  slot: Extract<SiteImageSlot, 'delivery_van_img' | 'delivery_promo_img'>
  key: 'deliveryVan' | 'deliveryPromo'
  badge: string
  label: string
  hint: string
  previewBg: string
  imageClass: string
}> = [
  {
    slot: 'delivery_van_img',
    key: 'deliveryVan',
    badge: 'Հատված 1 · Էջի վերև',
    label: 'Առաքման էջի գլխավոր նկար',
    hint: 'Ցուցադրվում է «Առաքում» էջի ամենավերևում՝ «Ձեր գնումները՝ մեր հոգածությամբ» բլոկի աջ կողմում։',
    previewBg: 'bg-[#F2FBF6]',
    imageClass: 'object-contain p-2',
  },
  {
    slot: 'delivery_promo_img',
    key: 'deliveryPromo',
    badge: 'Հատված 2 · Կանաչ պրոմո բլոկ',
    label: 'Առաքման էջի հատուկ առաջարկի նկար',
    hint: 'Ցուցադրվում է «Առաքում» էջի միջնամասում՝ «Անվճար առաքում» կանաչ բանների աջ կողմում։',
    previewBg: 'bg-[#D6F5E5]',
    imageClass: 'object-contain p-2',
  },
]

interface DeliveryImagesSectionProps {
  siteImages: SiteImagesMap | null
  customImageSlots: Set<SiteImageSlot>
  uploadingSlot: SiteImageSlot | null
  onSiteImageFileChange: (
    slot: SiteImageSlot,
    e: ChangeEvent<HTMLInputElement>,
  ) => Promise<void>
  onDeleteSiteImage: (slot: SiteImageSlot) => Promise<void>
}

export function DeliveryImagesSection({
  siteImages,
  customImageSlots,
  uploadingSlot,
  onSiteImageFileChange,
  onDeleteSiteImage,
}: DeliveryImagesSectionProps) {
  return (
    <section className="space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2F0] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[#E7FCF2] px-1.5 text-[11px] font-extrabold text-[#0E9F5A]">
            2
          </span>
          <div>
            <h3 className="text-sm font-bold text-[#1A2433]">
              «Առաքում» էջի նկարներ (/delivery)
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              «Առաքում» էջում կա ընդամենը 2 նկար։ Փոխարինեք կամ վերականգնեք յուրաքանչյուրը
              (PNG, WebP, JPG, GIF)։
            </p>
          </div>
        </div>
        <a
          href="/delivery"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Դիտել էջում</span>
        </a>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {DELIVERY_PAGE_IMAGES.map((item) => {
          const imgUrl = siteImages?.[item.key] || null
          const isBusy = uploadingSlot === item.slot
          const hasCustom = customImageSlots.has(item.slot)

          return (
            <div
              key={item.slot}
              className="flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#FAFAFB]"
            >
              <div className={`relative h-44 w-full overflow-hidden ${item.previewBg}`}>
                {imgUrl ? (
                  <img
                    src={imgUrl}
                    alt={item.label}
                    className={`h-full w-full select-none ${item.imageClass}`}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-[#9CA3AF]">
                    Նկար չկա
                  </div>
                )}
                <span className="absolute top-2.5 left-2.5 rounded-md bg-black/60 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                  {item.badge}
                </span>
                <span
                  className={`absolute top-2.5 right-2.5 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                    hasCustom
                      ? 'bg-[#0E9F5A] text-white'
                      : 'bg-white/95 text-[#475569] shadow-2xs'
                  }`}
                >
                  {hasCustom ? 'Ձեր վերբեռնած նկարը' : 'Լռելյայն նկար'}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between gap-3 bg-white p-4">
                <div>
                  <p className="text-xs font-bold text-[#1A2433]">{item.label}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#6B7280]">
                    {item.hint}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3.5 py-1.5 text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1] ${
                      isBusy || Boolean(uploadingSlot)
                        ? 'pointer-events-none opacity-60'
                        : ''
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
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5" />
                    )}
                    <span>{isBusy ? 'Վերբեռնվում է…' : 'Փոխել նկարը'}</span>
                  </label>

                  {hasCustom && (
                    <button
                      type="button"
                      disabled={Boolean(uploadingSlot)}
                      onClick={() => void onDeleteSiteImage(item.slot)}
                      aria-label={`Վերականգնել ${item.label}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Վերականգնել</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
