import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { ImagePlus, Loader2, Plus, Trash2, X } from 'lucide-react'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { useToastActions } from '~/context/ToastContext'
import { validateImageFile } from '~/utils/imageFile'
import { getSiteImages, getSiteLogoUrl, type SiteImageSlot } from '~/lib/media'
import {
  deleteSiteImage,
  deleteSiteLogo,
  getContact,
  getSiteSettings,
  updateContact,
  updateSiteImage,
  updateSiteLogo,
} from '~/services/adminApi'
import type { SiteImagesMap } from '~/types/shop'
import { setLiveSiteLogoUrl } from '~/store/siteLogoStore'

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

export const Route = createFileRoute('/admin/contact')({
  component: AdminContactPage,
})

function AdminContactPage() {
  const router = useRouter()
  const { showToast } = useToastActions()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Site logo & images state
  const [siteLogoUrl, setSiteLogoUrl] = useState<string | null>(null)
  const [siteImages, setSiteImages] = useState<SiteImagesMap | null>(null)
  const [customImageSlots, setCustomImageSlots] = useState<Set<SiteImageSlot>>(() => new Set())
  const [uploadingSlot, setUploadingSlot] = useState<SiteImageSlot | null>(null)
  const [hasCustomLogoFile, setHasCustomLogoFile] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoFailed, setLogoFailed] = useState(false)
  const logoInputRef = useRef<HTMLInputElement>(null)

  // Contact & delivery state
  const [companyName, setCompanyName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  const [workingHours, setWorkingHours] = useState('')
  const [deliveryDuration, setDeliveryDuration] = useState('35-50 րոպե')
  const [mapIframe, setMapIframe] = useState('')
  const [facebook, setFacebook] = useState('')
  const [instagram, setInstagram] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [telegram, setTelegram] = useState('')
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState('10000')
  const [deliveryFee, setDeliveryFee] = useState('800')
  const [defaultDistrict, setDefaultDistrict] = useState('Ք․ Արթիկ')
  const [districts, setDistricts] = useState<string[]>([])
  const [newDistrict, setNewDistrict] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [contact, siteSettings] = await Promise.all([getContact(), getSiteSettings()])
      if (contact) {
        setCompanyName(contact.companyName || '')
        setPhone(contact.phone || '')
        setEmail(contact.email || '')
        setAddress(contact.address || '')
        setWorkingHours(contact.workingHours?.daily || '')
        setDeliveryDuration(contact.workingHours?.deliveryDuration || '35-50 րոպե')
        setMapIframe(contact.map_iframe || '')
        setFacebook(contact.facebook || '')
        setInstagram(contact.instagram || '')
        setWhatsapp(contact.whatsapp || '')
        setTelegram(contact.telegram || '')
        setFreeDeliveryThreshold(String(contact.freeDeliveryThreshold ?? 10000))
        setDeliveryFee(String(contact.deliveryFee ?? 800))
        setDefaultDistrict(contact.defaultDeliveryDistrict || 'Ք․ Արթիկ')
        setDistricts(Array.isArray(contact.deliveryDistricts) ? contact.deliveryDistricts : [])
      }
      const resolvedLogo = getSiteLogoUrl(siteSettings)
      setSiteLogoUrl(resolvedLogo)
      setSiteImages(getSiteImages(siteSettings))
      const uploadedSlots = new Set<SiteImageSlot>()
      for (const f of siteSettings?.files ?? []) {
        if (f?.name_used) uploadedSlots.add(f.name_used as SiteImageSlot)
      }
      setCustomImageSlots(uploadedSlots)
      setHasCustomLogoFile(uploadedSlots.has('logo_img'))
      setLogoFailed(false)
      setLiveSiteLogoUrl(resolvedLogo)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Տվյալների բեռնման սխալ', 'Սխալ')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleSaveContact = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      await updateContact({
        companyName: companyName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        map_iframe: mapIframe.trim(),
        facebook: facebook.trim() || null,
        instagram: instagram.trim() || null,
        whatsapp: whatsapp.trim() || null,
        telegram: telegram.trim() || null,
        workingHours: {
          daily: workingHours.trim() || '09:00 - 23:00',
          deliveryDuration: deliveryDuration.trim() || '35-50 րոպե',
        },
        freeDeliveryThreshold: Math.max(0, Number(freeDeliveryThreshold) || 0),
        deliveryFee: Math.max(0, Number(deliveryFee) || 0),
        defaultDeliveryDistrict: defaultDistrict.trim() || districts[0] || 'Ք․ Արթիկ',
        deliveryDistricts: districts,
      })
      void router.invalidate()
      showToast('Կոնտակտային և առաքման տվյալները պահպանվեցին')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Պահպանման սխալ', 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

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
      const nextUrl = getSiteLogoUrl(updated)
      setSiteLogoUrl(nextUrl)
      setSiteImages(getSiteImages(updated))
      const uploadedSlots = new Set<SiteImageSlot>()
      for (const f of updated?.files ?? []) {
        if (f?.name_used) uploadedSlots.add(f.name_used as SiteImageSlot)
      }
      setCustomImageSlots(uploadedSlots)
      setHasCustomLogoFile(uploadedSlots.has('logo_img'))
      setLogoFailed(false)
      setLiveSiteLogoUrl(nextUrl)
      void router.invalidate()
      showToast('Կայքի լոգոն հաջողությամբ թարմացվեց')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Լոգոն թարմացնելու սխալ', 'Սխալ')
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
      const nextUrl = getSiteLogoUrl(refreshed)
      setSiteLogoUrl(nextUrl)
      setSiteImages(getSiteImages(refreshed))
      const uploadedSlots = new Set<SiteImageSlot>()
      for (const f of refreshed?.files ?? []) {
        if (f?.name_used) uploadedSlots.add(f.name_used as SiteImageSlot)
      }
      setCustomImageSlots(uploadedSlots)
      setHasCustomLogoFile(uploadedSlots.has('logo_img'))
      setLogoFailed(false)
      setLiveSiteLogoUrl(nextUrl)
      void router.invalidate()
      showToast('Լոգոն վերականգնվեց սերվերի լռելյայն տարբերակին')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Լոգոն հեռացնելու սխալ', 'Սխալ')
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleSiteImageFileChange = async (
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
      setSiteImages(getSiteImages(updated))
      const uploadedSlots = new Set<SiteImageSlot>()
      for (const f of updated?.files ?? []) {
        if (f?.name_used) uploadedSlots.add(f.name_used as SiteImageSlot)
      }
      setCustomImageSlots(uploadedSlots)
      void router.invalidate()
      showToast('Նկարը հաջողությամբ թարմացվեց')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Նկարը թարմացնելու սխալ', 'Սխալ')
    } finally {
      setUploadingSlot(null)
    }
  }

  const handleDeleteSiteImage = async (slot: SiteImageSlot) => {
    if (uploadingSlot) return
    setUploadingSlot(slot)
    try {
      await deleteSiteImage(slot)
      const refreshed = await getSiteSettings()
      setSiteImages(getSiteImages(refreshed))
      const uploadedSlots = new Set<SiteImageSlot>()
      for (const f of refreshed?.files ?? []) {
        if (f?.name_used) uploadedSlots.add(f.name_used as SiteImageSlot)
      }
      setCustomImageSlots(uploadedSlots)
      void router.invalidate()
      showToast('Նկարը վերականգնվեց սերվերի լռելյայն տարբերակին')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Նկարը հեռացնելու սխալ', 'Սխալ')
    } finally {
      setUploadingSlot(null)
    }
  }

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում են կոնտակտային տվյալները...">
      <div className="space-y-6 rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-32 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white p-2">
              {!logoFailed && siteLogoUrl ? (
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
              onChange={(e) => void handleLogoFileChange(e)}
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
                onClick={() => void handleDeleteLogo()}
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
                        onChange={(e) => void handleSiteImageFileChange(item.slot, e)}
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
                        onClick={() => void handleDeleteSiteImage(item.slot)}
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

        <form onSubmit={handleSaveContact} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
              <h3 className="text-sm font-bold text-[#1A2433]">Հիմնական կոնտակտներ</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Խանութի անվանում *
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Հեռախոսահամար *
                  </label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Էլ․ հասցե *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Աշխատանքային ժամեր
                  </label>
                  <input
                    type="text"
                    value={workingHours}
                    onChange={(e) => setWorkingHours(e.target.value)}
                    placeholder="09:00 - 23:00"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Հասցե *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Քարտեզի հղում (Google Maps / OpenStreetMap)
                  </label>
                  <input
                    type="url"
                    value={mapIframe}
                    onChange={(e) => setMapIframe(e.target.value)}
                    placeholder="https://www.google.com/maps?q=40.6175,43.965"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                  <p className="mt-1 text-[11px] text-[#6B7280]">
                    Տեղադրեք Google Maps կամ OpenStreetMap Embed https:// հղումը․ այն ավտոմատ կցուցադրվի «Կոնտակտներ» էջում։
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-5">
              <h3 className="text-sm font-bold text-[#1A2433]">Առաքում և սոցցանցեր</h3>
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                <div className="flex flex-col justify-end">
                  <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
                    Անվճար առաքման շեմ (֏)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={freeDeliveryThreshold}
                    onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
                    Առաքման վճար (֏)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
                    Հիմնական տարածք
                  </label>
                  <input
                    type="text"
                    value={defaultDistrict}
                    onChange={(e) => setDefaultDistrict(e.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <label className="mb-1.5 block whitespace-nowrap text-xs font-semibold text-[#374151]">
                    Առաքման միջին տևողություն
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={deliveryDuration}
                    onChange={(e) => setDeliveryDuration(e.target.value)}
                    placeholder="35-50 րոպե"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-[#374151]">
                  Առաքման հասանելի բնակավայրեր
                </span>
                <div className="flex flex-wrap gap-2">
                  {districts.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3 py-1 text-xs font-semibold text-[#0E9F5A]"
                    >
                      <span>{d}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDistricts((prev) => prev.filter((item) => item !== d))
                        }
                        className="text-[#0E9F5A]/70 hover:text-rose-600"
                        aria-label={`Հեռացնել ${d}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newDistrict}
                    onChange={(e) => setNewDistrict(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        const clean = newDistrict.trim()
                        if (!clean || districts.includes(clean)) return
                        setDistricts((prev) => [...prev, clean])
                        setNewDistrict('')
                      }
                    }}
                    placeholder="Ավելացնել բնակավայր (օր․ Ք․ Աշտարակ)"
                    className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newDistrict.trim()
                      if (!clean || districts.includes(clean)) return
                      setDistricts((prev) => [...prev, clean])
                      setNewDistrict('')
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Ավելացնել</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3 border-t border-[#E5E7EB] pt-4">
                <div>
                  <span className="block text-xs font-bold text-[#1A2433]">
                    Սոցիալական հարթակներ (ֆուտեր)
                  </span>
                  <p className="mt-0.5 text-[11px] text-[#6B7280]">
                    Լրացված հղումները ավտոմատ կցուցադրվեն կայքի ֆուտերի «Սկսել գնումները» կոճակի տակ։ Դատարկ դաշտերը թաքցվում են։
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#374151]">
                      Facebook
                    </label>
                    <input
                      type="url"
                      value={facebook}
                      onChange={(e) => setFacebook(e.target.value)}
                      placeholder="https://facebook.com/plusminus"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#374151]">
                      Instagram
                    </label>
                    <input
                      type="url"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="https://instagram.com/plusminus"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#374151]">
                      WhatsApp
                    </label>
                    <input
                      type="url"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="https://wa.me/37410500888"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#374151]">
                      Telegram
                    </label>
                    <input
                      type="url"
                      value={telegram}
                      onChange={(e) => setTelegram(e.target.value)}
                      placeholder="https://t.me/plusminus"
                      className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#10B468]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-[#E5E7EB] pt-4">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#10B468] px-6 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
            >
              {saving ? 'Պահպանվում է...' : 'Պահպանել կոնտակտները'}
            </button>
          </div>
        </form>
      </div>
    </AdminPageReveal>
  )
}
