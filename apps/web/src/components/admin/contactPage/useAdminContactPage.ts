import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { useRouter } from '@tanstack/react-router'
import { useToastActions } from '~/context/ToastContext'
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
import { setLiveSiteLogoUrl } from '~/store/siteLogoStore'
import type { SiteImagesMap } from '~/types/shop'
import { validateImageFile } from '~/utils/imageFile'

function extractUploadedSlots(
  files?: Array<{ name_used?: string | null } | null>,
): Set<SiteImageSlot> {
  const slots = new Set<SiteImageSlot>()
  for (const f of files ?? []) {
    if (f?.name_used) slots.add(f.name_used as SiteImageSlot)
  }
  return slots
}

export function useAdminContactPage() {
  const router = useRouter()
  const { showToast } = useToastActions()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [siteLogoUrl, setSiteLogoUrl] = useState<string | null>(null)
  const [siteImages, setSiteImages] = useState<SiteImagesMap | null>(null)
  const [customImageSlots, setCustomImageSlots] = useState<Set<SiteImageSlot>>(() => new Set())
  const [uploadingSlot, setUploadingSlot] = useState<SiteImageSlot | null>(null)
  const [hasCustomLogoFile, setHasCustomLogoFile] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoFailed, setLogoFailed] = useState(false)
  const logoInputRef = useRef<HTMLInputElement>(null)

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

  const applySiteSettings = useCallback(
    (settings: Awaited<ReturnType<typeof getSiteSettings>>, syncLogo: boolean) => {
      setSiteImages(getSiteImages(settings))
      const uploadedSlots = extractUploadedSlots(settings?.files)
      setCustomImageSlots(uploadedSlots)
      if (syncLogo) {
        const resolvedLogo = getSiteLogoUrl(settings)
        setSiteLogoUrl(resolvedLogo)
        setHasCustomLogoFile(uploadedSlots.has('logo_img'))
        setLogoFailed(false)
        setLiveSiteLogoUrl(resolvedLogo)
      }
    },
    [],
  )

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
      applySiteSettings(siteSettings, true)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Տվյալների բեռնման սխալ', 'Սխալ')
    } finally {
      setLoading(false)
    }
  }, [applySiteSettings, showToast])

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
      applySiteSettings(updated, true)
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
      applySiteSettings(refreshed, true)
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
      applySiteSettings(updated, false)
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
      applySiteSettings(refreshed, false)
      void router.invalidate()
      showToast('Նկարը վերականգնվեց սերվերի լռելյայն տարբերակին')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Նկարը հեռացնելու սխալ', 'Սխալ')
    } finally {
      setUploadingSlot(null)
    }
  }

  const addDistrict = () => {
    const clean = newDistrict.trim()
    if (!clean || districts.includes(clean)) return
    setDistricts((prev) => [...prev, clean])
    setNewDistrict('')
  }

  const removeDistrict = (district: string) => {
    setDistricts((prev) => prev.filter((item) => item !== district))
  }

  return {
    loading,
    saving,
    siteLogoUrl,
    siteImages,
    customImageSlots,
    uploadingSlot,
    hasCustomLogoFile,
    uploadingLogo,
    logoFailed,
    setLogoFailed,
    logoInputRef,
    companyName,
    setCompanyName,
    phone,
    setPhone,
    email,
    setEmail,
    address,
    setAddress,
    workingHours,
    setWorkingHours,
    deliveryDuration,
    setDeliveryDuration,
    mapIframe,
    setMapIframe,
    facebook,
    setFacebook,
    instagram,
    setInstagram,
    whatsapp,
    setWhatsapp,
    telegram,
    setTelegram,
    freeDeliveryThreshold,
    setFreeDeliveryThreshold,
    deliveryFee,
    setDeliveryFee,
    defaultDistrict,
    setDefaultDistrict,
    districts,
    newDistrict,
    setNewDistrict,
    addDistrict,
    removeDistrict,
    handleSaveContact,
    handleLogoFileChange,
    handleDeleteLogo,
    handleSiteImageFileChange,
    handleDeleteSiteImage,
  }
}
