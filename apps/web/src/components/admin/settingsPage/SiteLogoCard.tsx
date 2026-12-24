import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useRouter } from '@tanstack/react-router'
import { ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { useToastActions } from '~/context/ToastContext'
import { getSiteLogoUrl } from '~/lib/media'
import { deleteSiteLogo, getSiteSettings, updateSiteLogo } from '~/services/adminApi'
import { setLiveSiteLogoUrl } from '~/store/siteLogoStore'
import { validateImageFile } from '~/utils/imageFile'

export function SiteLogoCard() {
  const router = useRouter()
  const { showToast } = useToastActions()
  const logoInputRef = useRef<HTMLInputElement>(null)

  const [loading, setLoading] = useState(true)
  const [siteLogoUrl, setSiteLogoUrl] = useState<string | null>(null)
  const [hasCustomLogoFile, setHasCustomLogoFile] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoFailed, setLogoFailed] = useState(false)

  const applyLogoSettings = useCallback(
    (settings: Awaited<ReturnType<typeof getSiteSettings>>) => {
      const resolvedLogo = getSiteLogoUrl(settings)
      const hasCustom = Boolean(
        settings?.files?.some((f) => f && f.name_used === 'logo_img'),
      )
      setSiteLogoUrl(resolvedLogo)
      setHasCustomLogoFile(hasCustom)
      setLogoFailed(false)
      setLiveSiteLogoUrl(resolvedLogo)
    },
    [],
  )

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const settings = await getSiteSettings()
        if (active) applyLogoSettings(settings)
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'Լոգոն բեռնելու սխալ',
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
  }, [applyLogoSettings, showToast])

  const handleLogoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || uploadingLogo) return

    const fileProblem = validateImageFile(file)
    if (fileProblem) {
      showToast(fileProblem, 'Սխալ')
      return
    }

    setUploadingLogo(true)
    try {
      const updated = await updateSiteLogo(file)
      applyLogoSettings(updated)
      void router.invalidate()
      showToast('Կայքի լոգոն հաջողությամբ թարմացվեց')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Լոգոն թարմացնելու սխալ',
        'Սխալ',
      )
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleDeleteLogo = async () => {
    if (uploadingLogo) return
    setUploadingLogo(true)
    try {
      await deleteSiteLogo()
      const refreshed = await getSiteSettings()
      applyLogoSettings(refreshed)
      void router.invalidate()
      showToast('Լոգոն վերականգնվեց սերվերի լռելյայն տարբերակին')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Լոգոն հեռացնելու սխալ',
        'Սխալ',
      )
    } finally {
      setUploadingLogo(false)
    }
  }

  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-32 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-2">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#10B468]" />
            ) : !logoFailed && siteLogoUrl ? (
              <img
                src={siteLogoUrl}
                alt="Կայքի լոգո"
                onError={() => setLogoFailed(true)}
                className="max-h-full w-auto object-contain select-none"
              />
            ) : (
              <span className="select-none text-sm font-extrabold tracking-[-0.03em] text-[#0E9F5A]">
                Plus-Minus
              </span>
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[#1A2433]">Կայքի լոգո</h3>
              {!loading && (
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                    hasCustomLogoFile
                      ? 'bg-[#E6FCF1] text-[#0E9F5A]'
                      : 'bg-[#F1F5F9] text-[#64748B]'
                  }`}
                >
                  {hasCustomLogoFile ? 'Ձեր վերբեռնածը' : 'Լռելյայն'}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Պահվում է բազայում և ցուցադրվում կայքի գլխամասում, ֆուտերում և ադմին պանելում։
              Թույլատրելի ձևաչափեր՝ PNG, WebP, JPG, GIF (մինչև 10 ՄԲ)։
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            id="admin-site-logo-file"
            name="logoFile"
            ref={logoInputRef}
            type="file"
            aria-label="Կայքի լոգոյի ֆայլ"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(e) => void handleLogoFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingLogo || loading}
            onClick={() => logoInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-4 py-2 text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1] disabled:opacity-60"
          >
            {uploadingLogo ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" />
            )}
            <span>{uploadingLogo ? 'Վերբեռնվում է…' : 'Փոխել լոգոն'}</span>
          </button>

          {hasCustomLogoFile && (
            <button
              type="button"
              disabled={uploadingLogo || loading}
              onClick={() => void handleDeleteLogo()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Վերականգնել լռելյայնը</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
