import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import { useRouter } from '@tanstack/react-router'
import { ExternalLink, ImagePlus, Loader2, Monitor, RotateCcw, Smartphone } from 'lucide-react'
import { useToastActions } from '~/context/ToastContext'
import { getSiteImages, type SiteImageSlot } from '~/lib/media'
import { deleteSiteImage, getSiteSettings, updateSiteImage } from '~/services/adminApi'
import type { SiteImagesMap } from '~/types/shop'
import { validateImageFile } from '~/utils/imageFile'

const SHOP_BANNER_SLOTS: Array<{
  slot: Extract<SiteImageSlot, 'shop_banner_img' | 'shop_banner_mobile_img'>
  key: 'shopBanner' | 'shopBannerMobile'
  badge: string
  label: string
  hint: string
  icon: 'desktop' | 'mobile'
}> = [
  {
    slot: 'shop_banner_img',
    key: 'shopBanner',
    badge: 'Համակարգչային · ≥768px',
    label: 'Խանութի վերին բաններ (համակարգչային)',
    hint: 'Ցուցադրվում է /shop էջի վերին հատվածում («Շաբաթվա լավագույն առաջարկները») մեծ էկրաններին։',
    icon: 'desktop',
  },
  {
    slot: 'shop_banner_mobile_img',
    key: 'shopBannerMobile',
    badge: 'Բջջային · <768px',
    label: 'Խանութի վերին բաններ (բջջային)',
    hint: 'Ցուցադրվում է /shop էջի վերին հատվածում հեռախոսների և փոքր էկրանների վրա։',
    icon: 'mobile',
  },
]

function extractSlots(files?: Array<{ name_used?: string | null } | null>): Set<SiteImageSlot> {
  const slots = new Set<SiteImageSlot>()
  for (const f of files ?? []) {
    if (f?.name_used) slots.add(f.name_used as SiteImageSlot)
  }
  return slots
}

export function ShopHeroBannerSection() {
  const router = useRouter()
  const { showToast } = useToastActions()

  const [loading, setLoading] = useState(true)
  const [siteImages, setSiteImages] = useState<SiteImagesMap | null>(null)
  const [customSlots, setCustomSlots] = useState<Set<SiteImageSlot>>(() => new Set())
  const [uploadingSlot, setUploadingSlot] = useState<SiteImageSlot | null>(null)

  const applySettings = useCallback(
    (settings: Awaited<ReturnType<typeof getSiteSettings>>) => {
      setSiteImages(getSiteImages(settings))
      setCustomSlots(extractSlots(settings?.files))
    },
    [],
  )

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const settings = await getSiteSettings()
        if (active) applySettings(settings)
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Խանութի բաններների բեռնման սխալ',
            'Սխալ',
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [applySettings, showToast])

  const handleFileChange = async (
    slot: SiteImageSlot,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || uploadingSlot) return
    const fileProblem = validateImageFile(file)
    if (fileProblem) {
      showToast(fileProblem, 'Սխալ')
      return
    }
    setUploadingSlot(slot)
    try {
      const updated = await updateSiteImage(slot, file)
      applySettings(updated)
      void router.invalidate()
      showToast('Խանութի բանները հաջողությամբ թարմացվեց')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Բանները թարմացնելու սխալ',
        'Սխալ',
      )
    } finally {
      setUploadingSlot(null)
    }
  }

  const handleDelete = async (slot: SiteImageSlot) => {
    if (uploadingSlot) return
    setUploadingSlot(slot)
    try {
      await deleteSiteImage(slot)
      const refreshed = await getSiteSettings()
      applySettings(refreshed)
      void router.invalidate()
      showToast('Բանները վերականգնվեց սերվերի լռելյայն տարբերակին')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Բանները վերականգնելու սխալ',
        'Սխալ',
      )
    } finally {
      setUploadingSlot(null)
    }
  }

  return (
    <div className="space-y-4 border-t border-[#F1F5F9] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#1A2433]">
            Խանութի էջի վերին բաններ (/shop)
          </h3>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Այս նկարները ցուցադրվում են «Խանութ» (/shop) էջի վերին «Շաբաթվա լավագույն
            առաջարկները» բաններում։
          </p>
        </div>
        <a
          href="/shop"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Դիտել խանութը</span>
        </a>
      </div>

      {loading ? (
        <div className="flex h-36 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAFAFB]">
          <Loader2 className="h-5 w-5 animate-spin text-[#10B468]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SHOP_BANNER_SLOTS.map((item) => {
            const imgUrl = siteImages?.[item.key] || null
            const isBusy = uploadingSlot === item.slot
            const hasCustom = customSlots.has(item.slot)
            const Icon = item.icon === 'desktop' ? Monitor : Smartphone

            return (
              <div
                key={item.slot}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white"
              >
                <div className="relative h-40 w-full overflow-hidden bg-[#F5F4EF]">
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={item.label}
                      className="h-full w-full object-cover object-right select-none"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-[#9CA3AF]">
                      Նկար չկա
                    </div>
                  )}
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-black/60 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                    <Icon className="h-3 w-3" />
                    <span>{item.badge}</span>
                  </span>
                  <span
                    className={`absolute top-2.5 right-2.5 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      hasCustom
                        ? 'bg-[#0E9F5A] text-white'
                        : 'bg-white/90 text-[#475569]'
                    }`}
                  >
                    {hasCustom ? 'Ձեր վերբեռնած նկարը' : 'Լռելյայն նկար'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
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
                        onChange={(e) => void handleFileChange(item.slot, e)}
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
                        onClick={() => void handleDelete(item.slot)}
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
      )}
    </div>
  )
}
