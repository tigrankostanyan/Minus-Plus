import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { ImagePlus, Loader2, LogOut, Plus, ShieldCheck, Trash2, X } from 'lucide-react'
import logoImg from '~/assets/logo.webp'
import { AdminEmailChangeCard } from '~/components/admin/AdminEmailChangeCard'
import { AdminNotificationsIntegrationCard } from '~/components/admin/AdminNotificationsIntegrationCard'
import { AdminPageReveal } from '~/components/admin/AdminPageReveal'
import { AdminTwoFactorCard } from '~/components/admin/AdminTwoFactorCard'
import { ConfirmDialog } from '~/components/admin/AdminUi'
import { useAdminAuth } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import { getAboutImageUrl, getSiteLogoUrl } from '~/lib/media'
import {
  deleteAboutImage,
  deleteSiteLogo,
  getAboutSettings,
  getContact,
  getMfaStatus,
  getSiteSettings,
  updateAboutSettings,
  updateContact,
  updateMyPassword,
  updateSiteLogo,
  type MfaStatusResponse,
} from '~/services/adminApi'
import { setLiveSiteLogoUrl } from '~/store/siteLogoStore'

export const Route = createFileRoute('/admin/settings')({
  component: AdminSettingsPage,
})

type SettingsTab = 'contact' | 'notifications' | 'about' | 'security'

function AdminSettingsPage() {
  const navigate = useNavigate()
  const router = useRouter()
  const { user, refreshUser, logoutAll } = useAdminAuth()
  const { showToast } = useToastActions()

  const [tab, setTab] = useState<SettingsTab>('contact')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [logoutAllOpen, setLogoutAllOpen] = useState(false)
  const [loggingOutAll, setLoggingOutAll] = useState(false)

  // Site logo state
  const [siteLogoUrl, setSiteLogoUrl] = useState<string | null>(null)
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

  // About settings
  const [aboutTitle, setAboutTitle] = useState('')
  const [aboutDescription, setAboutDescription] = useState('')
  const [aboutImageUrl, setAboutImageUrl] = useState<string | null>(null)
  const [hasCustomAboutImage, setHasCustomAboutImage] = useState(false)
  const [uploadingAboutImage, setUploadingAboutImage] = useState(false)
  const aboutImageInputRef = useRef<HTMLInputElement>(null)

  // Security / password change & 2FA
  const [passwordCurrent, setPasswordCurrent] = useState('')
  const [passwordNew, setPasswordNew] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [passwordTotpCode, setPasswordTotpCode] = useState('')
  const [securityError, setSecurityError] = useState<string | null>(null)
  const [mfaStatus, setMfaStatus] = useState<MfaStatusResponse | null>(null)
  const [mfaLoading, setMfaLoading] = useState(true)

  const loadMfaStatus = useCallback(async () => {
    setMfaLoading(true)
    try {
      const status = await getMfaStatus()
      setMfaStatus(status)
    } catch {
      // Keep UI functional even if status check fails transiently
    } finally {
      setMfaLoading(false)
    }
  }, [])

  const refreshSecurityState = useCallback(async () => {
    await Promise.all([refreshUser(), loadMfaStatus()])
  }, [refreshUser, loadMfaStatus])

  const loadSettings = useCallback(async () => {
    setLoading(true)
    try {
      const [contact, about, siteSettings] = await Promise.all([
        getContact(),
        getAboutSettings(),
        getSiteSettings(),
      ])
      if (contact) {
        setCompanyName(contact.companyName || '')
        setPhone(contact.phone || '')
        setEmail(contact.email || '')
        setAddress(contact.address || '')
        setWorkingHours(contact.workingHours?.daily || '')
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
      if (about) {
        setAboutTitle(about.title || '')
        setAboutDescription(about.description || '')
        setAboutImageUrl(getAboutImageUrl(about))
        setHasCustomAboutImage(
          Boolean(about.files?.some((f) => f.name_used === 'about_img')),
        )
      }
      const resolvedLogo = getSiteLogoUrl(siteSettings)
      setSiteLogoUrl(resolvedLogo)
      setHasCustomLogoFile(
        Boolean(siteSettings?.files?.some((f) => f.name_used === 'logo_img')),
      )
      setLogoFailed(false)
      setLiveSiteLogoUrl(resolvedLogo)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Տվյալների բեռնման սխալ', 'Սխալ')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void loadSettings()
    void loadMfaStatus()
  }, [loadSettings, loadMfaStatus])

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
        workingHours: { daily: workingHours.trim() || '09:00 - 23:00' },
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

  const handleSaveAbout = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      await updateAboutSettings({
        title: aboutTitle.trim(),
        description: aboutDescription.trim(),
      })
      void router.invalidate()
      showToast('«Մեր մասին» բաժինը թարմացվեց')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Պահպանման սխալ', 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

  const handleAboutImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || uploadingAboutImage) return
    if (file.size > 10 * 1024 * 1024) {
      showToast('Նկարի չափը չպետք է գերազանցի 10 ՄԲ-ը', 'Սխալ')
      return
    }
    setUploadingAboutImage(true)
    try {
      const updated = await updateAboutSettings({
        title: aboutTitle.trim(),
        description: aboutDescription.trim(),
        image: file,
      })
      setAboutImageUrl(getAboutImageUrl(updated))
      setHasCustomAboutImage(
        Boolean(updated.files?.some((f) => f.name_used === 'about_img')),
      )
      void router.invalidate()
      showToast('«Մեր մասին» էջի նկարը հաջողությամբ թարմացվեց')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Նկարը թարմացնելու սխալ', 'Սխալ')
    } finally {
      setUploadingAboutImage(false)
    }
  }

  const handleDeleteAboutImage = async () => {
    if (uploadingAboutImage) return
    setUploadingAboutImage(true)
    try {
      await deleteAboutImage()
      setAboutImageUrl(null)
      setHasCustomAboutImage(false)
      void router.invalidate()
      showToast('Նկարը հեռացվեց․ ցուցադրվում է լռելյայն նկարը')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Նկարը հեռացնելու սխալ', 'Սխալ')
    } finally {
      setUploadingAboutImage(false)
    }
  }

  const handleLogoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || uploadingLogo) return

    if (file.size > 10 * 1024 * 1024) {
      showToast('Նկարի չափը չպետք է գերազանցի 10 ՄԲ-ը', 'Սխալ')
      return
    }

    setUploadingLogo(true)
    try {
      const updated = await updateSiteLogo(file)
      const nextUrl = getSiteLogoUrl(updated)
      setSiteLogoUrl(nextUrl)
      setHasCustomLogoFile(
        Boolean(updated?.files?.some((f) => f.name_used === 'logo_img')),
      )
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
      setSiteLogoUrl(null)
      setHasCustomLogoFile(false)
      setLogoFailed(false)
      setLiveSiteLogoUrl(null)
      void router.invalidate()
      showToast('Լոգոն հեռացվեց․ ցուցադրվում է լռելյայն լոգոն')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Լոգոն հեռացնելու սխալ', 'Սխալ')
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSecurityError(null)
    if (passwordNew.length < 8) {
      setSecurityError('Նոր գաղտնաբառը պետք է պարունակի առնվազն 8 նիշ')
      return
    }
    if (passwordNew !== passwordConfirm) {
      setSecurityError('Նոր գաղտնաբառերը չեն համընկնում')
      return
    }
    const cleanTotp = passwordTotpCode.replace(/\s+/g, '')
    if (mfaStatus?.enabled && !/^\d{6}$/.test(cleanTotp)) {
      setSecurityError('Մուտքագրեք Google Authenticator-ի 6-նիշանոց կոդը')
      return
    }
    setSaving(true)
    try {
      await updateMyPassword({
        passwordCurrent,
        password: passwordNew,
        totpCode: mfaStatus?.enabled ? cleanTotp : undefined,
      })
      setPasswordCurrent('')
      setPasswordNew('')
      setPasswordConfirm('')
      setPasswordTotpCode('')
      showToast('Գաղտնաբառը հաջողությամբ թարմացվեց')
      void refreshSecurityState()
    } catch (err) {
      setSecurityError(err instanceof Error ? err.message : 'Չհաջողվեց փոխել գաղտնաբառը')
    } finally {
      setSaving(false)
    }
  }

  const handleLogoutAll = async () => {
    if (loggingOutAll) return
    setLoggingOutAll(true)
    try {
      await logoutAll()
      setLogoutAllOpen(false)
      showToast('Բոլոր սեսիաները դադարեցվեցին')
      void navigate({ to: '/admin/login', replace: true })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Չհաջողվեց դուրս գալ սարքերից', 'Սխալ')
    } finally {
      setLoggingOutAll(false)
    }
  }

  return (
    <AdminPageReveal loading={loading} label="Բեռնվում են կարգավորումները...">
      <div className="space-y-5">
      <div className="rounded-[22px] border border-[#EEF2F6] bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center gap-6 border-b border-[#F1F5F9] px-6 pt-4">
          {[
            { id: 'contact' as const, label: 'Կոնտակտ և առաքում' },
            { id: 'notifications' as const, label: 'Telegram / WhatsApp' },
            { id: 'about' as const, label: 'Մեր մասին' },
            { id: 'security' as const, label: 'Անվտանգություն' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`border-b-2 pb-3.5 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'border-[#10B981] font-bold text-[#0F172A]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-6">
          {tab === 'contact' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#EFEFF2] bg-[#FAFAFB] p-5">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-32 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white p-2">
                    <img
                      src={logoFailed ? logoImg : siteLogoUrl || logoImg}
                      alt="Կայքի լոգո"
                      onError={() => setLogoFailed(true)}
                      className="max-h-full w-auto object-contain select-none"
                    />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1F2937]">Կայքի լոգո</h3>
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#BCE3C9] bg-[#F3FBF7] px-4 py-2 text-xs font-bold text-[#18754B] transition-colors hover:bg-[#DEF9EC] disabled:opacity-60"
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Հեռացնել</span>
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={handleSaveContact} className="space-y-6">
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <div className="space-y-4 rounded-2xl border border-[#EFEFF2] bg-[#FAFAFB] p-5">
                  <h3 className="text-sm font-bold text-[#1F2937]">Հիմնական կոնտակտներ</h3>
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
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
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
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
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
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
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
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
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
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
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
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                      />
                      <p className="mt-1 text-[11px] text-[#6B7280]">
                        Տեղադրեք Google Maps կամ OpenStreetMap Embed https:// հղումը․ այն ավտոմատ կցուցադրվի «Կոնտակտներ» էջում։
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 rounded-2xl border border-[#EFEFF2] bg-[#FAFAFB] p-5">
                  <h3 className="text-sm font-bold text-[#1F2937]">Առաքում և սոցցանցեր</h3>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#374151]">
                        Անվճար առաքման շեմ (֏)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={freeDeliveryThreshold}
                        onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#374151]">
                        Առաքման վճար (֏)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={deliveryFee}
                        onChange={(e) => setDeliveryFee(e.target.value)}
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#374151]">
                        Հիմնական տարածք
                      </label>
                      <input
                        type="text"
                        value={defaultDistrict}
                        onChange={(e) => setDefaultDistrict(e.target.value)}
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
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
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#BCE3C9] bg-[#F3FBF7] px-3 py-1 text-xs font-semibold text-[#249360]"
                        >
                          <span>{d}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDistricts((prev) => prev.filter((item) => item !== d))
                            }
                            className="text-[#249360]/70 hover:text-rose-600"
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
                        className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#3BB77E]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const clean = newDistrict.trim()
                          if (!clean || districts.includes(clean)) return
                          setDistricts((prev) => [...prev, clean])
                          setNewDistrict('')
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Ավելացնել</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-[#EFEFF2] pt-4">
                    <div>
                      <span className="block text-xs font-bold text-[#1F2937]">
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
                          className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#3BB77E]"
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
                          className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#3BB77E]"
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
                          className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#3BB77E]"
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
                          className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs outline-none focus:border-[#3BB77E]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-[#EFEFF2] pt-4">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#3BB77E] px-6 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#249360] disabled:opacity-60"
                >
                  {saving ? 'Պահպանվում է...' : 'Պահպանել կոնտակտները'}
                </button>
              </div>
              </form>
            </div>
          )}

          {tab === 'notifications' && <AdminNotificationsIntegrationCard />}

          {tab === 'about' && (
            <form onSubmit={handleSaveAbout} className="w-full space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#EFEFF2] bg-[#FAFAFB] p-5">
                <div className="flex items-center gap-4">
                  <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
                    {aboutImageUrl ? (
                      <img
                        src={aboutImageUrl}
                        alt="Մեր մասին նկար"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="px-2 text-center text-[11px] font-medium text-[#9CA3AF]">
                        Լռելյայն նկար
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1F2937]">«Մեր մասին» էջի նկար</h3>
                    <p className="mt-0.5 text-xs text-[#6B7280]">
                      Ցուցադրվում է կայքի «Մեր մասին» էջի գլխամասում։ PNG, WebP, JPG, GIF (մինչև 10 ՄԲ)։
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={aboutImageInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => void handleAboutImageChange(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingAboutImage}
                    onClick={() => aboutImageInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#BCE3C9] bg-[#F3FBF7] px-4 py-2 text-xs font-bold text-[#18754B] transition-colors hover:bg-[#DEF9EC] disabled:opacity-60"
                  >
                    {uploadingAboutImage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5" />
                    )}
                    <span>{uploadingAboutImage ? 'Վերբեռնվում է...' : 'Փոխել նկարը'}</span>
                  </button>

                  {hasCustomAboutImage && (
                    <button
                      type="button"
                      disabled={uploadingAboutImage}
                      onClick={() => void handleDeleteAboutImage()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Հեռացնել</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Վերնագիր
                </label>
                <input
                  type="text"
                  value={aboutTitle}
                  onChange={(e) => setAboutTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Նկարագրություն (ցուցադրվում է կայքի «Մեր մասին» էջում)
                </label>
                <textarea
                  rows={5}
                  value={aboutDescription}
                  onChange={(e) => setAboutDescription(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                />
              </div>
              <div className="flex justify-end border-t border-[#EFEFF2] pt-4">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#3BB77E] px-6 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#249360] disabled:opacity-60"
                >
                  {saving ? 'Պահպանվում է...' : 'Պահպանել փոփոխությունները'}
                </button>
              </div>
            </form>
          )}

          {tab === 'security' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-6">
                <div className="space-y-4 rounded-2xl border border-[#EFEFF2] bg-[#FAFAFB] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BCE3C9] bg-[#F3FBF7] p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#249360] shadow-xs">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#1F2937]">{user?.name}</p>
                        <p className="text-xs text-[#4B5563]">{user?.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                          mfaStatus?.enabled
                            ? 'bg-[#059E56] text-white'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {mfaStatus?.enabled ? '2FA միացված է' : '2FA անջատված է'}
                      </span>
                      <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#249360]">
                        Ադմին
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#EFEFF2] bg-white p-4">
                    <p className="text-xs font-semibold text-[#1F2937]">Ակտիվ սեսիաներ</p>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      Եթե կասկածում եք, որ այլ սարքից մուտք է կատարվել, կարող եք միանգամից դադարեցնել բոլոր սեսիաները։
                    </p>
                    <button
                      type="button"
                      onClick={() => setLogoutAllOpen(true)}
                      className="mt-3 inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Դուրս գալ բոլոր սարքերից</span>
                    </button>
                  </div>
                </div>

                <AdminTwoFactorCard
                  mfaStatus={mfaStatus}
                  loadingStatus={mfaLoading}
                  onStatusChange={refreshSecurityState}
                />
              </div>

              <div className="space-y-6">
                <AdminEmailChangeCard
                  currentEmail={user?.email || ''}
                  mfaEnabled={Boolean(mfaStatus?.enabled)}
                  onEmailChanged={refreshSecurityState}
                />

                <form
                  onSubmit={handleUpdatePassword}
                  className="space-y-3.5 rounded-2xl border border-[#EFEFF2] bg-[#FAFAFB] p-5"
                >
                  <h3 className="text-sm font-bold text-[#1F2937]">Փոխել գաղտնաբառը</h3>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#374151]">
                      Ընթացիկ գաղտնաբառ
                    </label>
                    <input
                      type="password"
                      required
                      value={passwordCurrent}
                      onChange={(e) => setPasswordCurrent(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#374151]">
                      Նոր գաղտնաբառ (առնվազն 8 նիշ)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={passwordNew}
                      onChange={(e) => setPasswordNew(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#374151]">
                      Կրկնել նոր գաղտնաբառը
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm outline-none focus:border-[#3BB77E]"
                    />
                  </div>
                  {mfaStatus?.enabled && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#374151]">
                        Google Authenticator-ի 6-նիշանոց կոդ
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={passwordTotpCode}
                        onChange={(e) =>
                          setPasswordTotpCode(
                            e.target.value.replace(/[^\d]/g, '').slice(0, 6),
                          )
                        }
                        placeholder="000000"
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-sm font-bold tracking-[0.35em] outline-none focus:border-[#3BB77E]"
                      />
                    </div>
                  )}
                  {securityError && (
                    <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
                      {securityError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#3BB77E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#249360] disabled:opacity-60"
                  >
                    {saving ? 'Թարմացվում է...' : 'Թարմացնել գաղտնաբառը'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={logoutAllOpen}
        onClose={() => !loggingOutAll && setLogoutAllOpen(false)}
        onConfirm={() => void handleLogoutAll()}
        loading={loggingOutAll}
        title="Դուրս գալ բոլոր սարքերից"
        description="Դուք և մյուս բոլոր սարքերը կդադարեցնեք ակտիվ սեսիաները և կուղղորդվեք մուտքի էջ։"
        confirmLabel="Դադարեցնել բոլորը"
      />
      </div>
    </AdminPageReveal>
  )
}
