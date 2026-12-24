import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { useRouter } from '@tanstack/react-router'
import { useToastActions } from '~/context/ToastContext'
import { getSiteImages, type SiteImageSlot } from '~/lib/media'
import { invalidateStorefrontCaches } from '~/services/product/cache'
import {
  deleteSiteImage,
  getContact,
  getSiteSettings,
  updateContact,
  updateSiteImage,
} from '~/services/adminApi'
import type { SiteImagesMap } from '~/types/shop'
import { buildOsmEmbedUrl } from '~/utils/geolocation'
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

  const [siteImages, setSiteImages] = useState<SiteImagesMap | null>(null)
  const [customImageSlots, setCustomImageSlots] = useState<Set<SiteImageSlot>>(() => new Set())
  const [uploadingSlot, setUploadingSlot] = useState<SiteImageSlot | null>(null)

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
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState('0')
  const [freeDeliveryMaxKm, setFreeDeliveryMaxKm] = useState('')
  const [maxDeliveryDistanceKm, setMaxDeliveryDistanceKm] = useState('300')
  const [deliveryFee, setDeliveryFee] = useState('0')
  const [deliveryFeePerKm, setDeliveryFeePerKm] = useState('100')
  const [storeLat, setStoreLat] = useState(40.6175)
  const [storeLng, setStoreLng] = useState(43.965)
  const [defaultDistrict, setDefaultDistrict] = useState('Ք․ Արթիկ')
  const [districts, setDistricts] = useState<string[]>([])
  const [newDistrict, setNewDistrict] = useState('')

  const applySiteSettings = useCallback(
    (settings: Awaited<ReturnType<typeof getSiteSettings>>) => {
      setSiteImages(getSiteImages(settings))
      setCustomImageSlots(extractUploadedSlots(settings?.files))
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
        setFreeDeliveryThreshold(String(contact.freeDeliveryThreshold ?? 0))
        setFreeDeliveryMaxKm(
          contact.freeDeliveryMaxKm !== undefined &&
            contact.freeDeliveryMaxKm !== null &&
            Number(contact.freeDeliveryMaxKm) > 0
            ? String(contact.freeDeliveryMaxKm)
            : '',
        )
        setMaxDeliveryDistanceKm(String(contact.maxDeliveryDistanceKm ?? 300))
        setDeliveryFee(String(contact.deliveryFee ?? 0))
        setDeliveryFeePerKm(String(contact.deliveryFeePerKm ?? 100))
        const lat = Number(contact.storeLat)
        const lng = Number(contact.storeLng)
        if (Number.isFinite(lat) && Number.isFinite(lng) && contact.storeLat != null && contact.storeLng != null) {
          setStoreLat(lat)
          setStoreLng(lng)
        }
        setDefaultDistrict(contact.defaultDeliveryDistrict || 'Ք․ Արթիկ')
        setDistricts(Array.isArray(contact.deliveryDistricts) ? contact.deliveryDistricts : [])
      }
      applySiteSettings(siteSettings)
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
        map_iframe: mapIframe.trim() || buildOsmEmbedUrl(storeLat, storeLng),
        facebook: facebook.trim() || null,
        instagram: instagram.trim() || null,
        whatsapp: whatsapp.trim() || null,
        telegram: telegram.trim() || null,
        workingHours: {
          daily: workingHours.trim() || '09:00 - 23:00',
          deliveryDuration: deliveryDuration.trim() || '35-50 րոպե',
        },
        freeDeliveryThreshold: Math.max(0, Math.round(Number(freeDeliveryThreshold) || 0)),
        freeDeliveryMaxKm:
          Number(freeDeliveryThreshold) > 0 && Number(freeDeliveryMaxKm) > 0
            ? Math.round(Number(freeDeliveryMaxKm) * 10) / 10
            : null,
        maxDeliveryDistanceKm: Math.max(1, Math.min(1000, Math.round(Number(maxDeliveryDistanceKm) || 300))),
        deliveryFee: Math.max(0, Math.round(Number(deliveryFee) || 0)),
        deliveryFeePerKm: Math.max(0, Math.round(Number(deliveryFeePerKm) || 0)),
        storeLat: Number(storeLat.toFixed(7)),
        storeLng: Number(storeLng.toFixed(7)),
        defaultDeliveryDistrict: defaultDistrict.trim() || districts[0] || 'Ք․ Արթիկ',
        deliveryDistricts: districts,
      })
      invalidateStorefrontCaches()
      void router.invalidate()
      showToast('Կոնտակտային և առաքման տվյալները պահպանվեցին')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Պահպանման սխալ', 'Սխալ')
    } finally {
      setSaving(false)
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
      applySiteSettings(updated)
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
      applySiteSettings(refreshed)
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
    siteImages,
    customImageSlots,
    uploadingSlot,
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
    freeDeliveryMaxKm,
    setFreeDeliveryMaxKm,
    maxDeliveryDistanceKm,
    setMaxDeliveryDistanceKm,
    deliveryFee,
    setDeliveryFee,
    deliveryFeePerKm,
    setDeliveryFeePerKm,
    storeLat,
    storeLng,
    handleStoreLocationChange: (lat: number, lng: number, resolvedAddress?: string) => {
      setStoreLat(lat)
      setStoreLng(lng)
      setMapIframe(buildOsmEmbedUrl(lat, lng))
      if (resolvedAddress && resolvedAddress.trim()) {
        setAddress(resolvedAddress.trim())
      }
    },
    defaultDistrict,
    setDefaultDistrict,
    districts,
    newDistrict,
    setNewDistrict,
    addDistrict,
    removeDistrict,
    handleSaveContact,
    handleSiteImageFileChange,
    handleDeleteSiteImage,
  }
}
