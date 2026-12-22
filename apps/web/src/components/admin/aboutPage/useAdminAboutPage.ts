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
import { getAboutImageUrl } from '~/lib/media'
import {
  deleteAboutImage,
  getAboutSettings,
  updateAboutSettings,
} from '~/services/adminApi'
import type { AboutMetricItem, AboutPageContent, AboutPrincipleItem } from '~/types/shop'
import { validateImageFile } from '~/utils/imageFile'
import {
  DEFAULT_ABOUT_TEXT,
  DEFAULT_METRICS,
  DEFAULT_PRINCIPLES,
  DEFAULT_STORY_DESCRIPTION,
  HERO_PRODUCE_IMAGE,
} from './constants'

export function useAdminAboutPage() {
  const router = useRouter()
  const { showToast } = useToastActions()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [aboutImageUrl, setAboutImageUrl] = useState<string | null>(null)
  const [hasCustomAboutImage, setHasCustomAboutImage] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const imageInputRef = useRef<HTMLInputElement>(null)

  const [eyebrow, setEyebrow] = useState<string>(DEFAULT_ABOUT_TEXT.eyebrow)
  const [title, setTitle] = useState<string>(DEFAULT_ABOUT_TEXT.title)
  const [description, setDescription] = useState(DEFAULT_STORY_DESCRIPTION)
  const [metrics, setMetrics] = useState<AboutMetricItem[]>(DEFAULT_METRICS)
  const [philosophyEyebrow, setPhilosophyEyebrow] = useState<string>(
    DEFAULT_ABOUT_TEXT.philosophyEyebrow,
  )
  const [philosophyTitle, setPhilosophyTitle] = useState<string>(
    DEFAULT_ABOUT_TEXT.philosophyTitle,
  )
  const [philosophyDescription, setPhilosophyDescription] = useState<string>(
    DEFAULT_ABOUT_TEXT.philosophyDescription,
  )
  const [dealCardEyebrow, setDealCardEyebrow] = useState<string>(
    DEFAULT_ABOUT_TEXT.dealCardEyebrow,
  )
  const [dealCardTitle, setDealCardTitle] = useState<string>(DEFAULT_ABOUT_TEXT.dealCardTitle)
  const [principles, setPrinciples] = useState<AboutPrincipleItem[]>(DEFAULT_PRINCIPLES)
  const [ctaBadge, setCtaBadge] = useState<string>(DEFAULT_ABOUT_TEXT.ctaBadge)
  const [ctaTitle, setCtaTitle] = useState<string>(DEFAULT_ABOUT_TEXT.ctaTitle)
  const [ctaDescription, setCtaDescription] = useState<string>(
    DEFAULT_ABOUT_TEXT.ctaDescription,
  )

  const buildContentPayload = (): AboutPageContent => ({
    eyebrow: eyebrow.trim(),
    metrics: metrics.map((m) => ({
      eyebrow: m.eyebrow.trim(),
      value: m.value.trim(),
      suffix: m.suffix,
      description: m.description.trim(),
    })),
    philosophyEyebrow: philosophyEyebrow.trim(),
    philosophyTitle: philosophyTitle.trim(),
    philosophyDescription: philosophyDescription.trim(),
    dealCardEyebrow: dealCardEyebrow.trim(),
    dealCardTitle: dealCardTitle.trim(),
    principles: principles.map((p) => ({
      number: p.number.trim(),
      title: p.title.trim(),
      description: p.description.trim(),
    })),
    ctaBadge: ctaBadge.trim(),
    ctaTitle: ctaTitle.trim(),
    ctaDescription: ctaDescription.trim(),
  })

  const loadAbout = useCallback(async () => {
    setLoading(true)
    try {
      const about = await getAboutSettings()
      if (about) {
        if (about.title) setTitle(about.title)
        if (about.description) setDescription(about.description)
        setAboutImageUrl(getAboutImageUrl(about))
        setHasCustomAboutImage(
          Boolean(about.files?.some((f) => f.name_used === 'about_img')),
        )
        const c = about.content
        if (c) {
          if (c.eyebrow) setEyebrow(c.eyebrow)
          if (c.metrics && c.metrics.length > 0) {
            setMetrics(
              DEFAULT_METRICS.map((def, idx) => ({
                eyebrow: c.metrics?.[idx]?.eyebrow ?? def.eyebrow,
                value: c.metrics?.[idx]?.value ?? def.value,
                suffix: c.metrics?.[idx]?.suffix ?? def.suffix,
                description: c.metrics?.[idx]?.description ?? def.description,
              })),
            )
          }
          if (c.philosophyEyebrow) setPhilosophyEyebrow(c.philosophyEyebrow)
          if (c.philosophyTitle) setPhilosophyTitle(c.philosophyTitle)
          if (c.philosophyDescription) setPhilosophyDescription(c.philosophyDescription)
          if (c.dealCardEyebrow !== undefined) setDealCardEyebrow(c.dealCardEyebrow)
          if (c.dealCardTitle !== undefined) setDealCardTitle(c.dealCardTitle)
          if (c.principles && c.principles.length > 0) {
            setPrinciples(
              DEFAULT_PRINCIPLES.map((def, idx) => ({
                number: c.principles?.[idx]?.number ?? def.number,
                title: c.principles?.[idx]?.title ?? def.title,
                description: c.principles?.[idx]?.description ?? def.description,
              })),
            )
          }
          if (c.ctaBadge) setCtaBadge(c.ctaBadge)
          if (c.ctaTitle) setCtaTitle(c.ctaTitle)
          if (c.ctaDescription !== undefined) setCtaDescription(c.ctaDescription)
        }
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Տվյալների բեռնման սխալ', 'Սխալ')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    void loadAbout()
  }, [loadAbout])

  const updateMetric = (idx: number, patch: Partial<AboutMetricItem>) => {
    setMetrics((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)))
  }

  const updatePrinciple = (idx: number, patch: Partial<AboutPrincipleItem>) => {
    setPrinciples((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)))
  }

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || uploadingImage) return
    const fileProblem = validateImageFile(file)
    if (fileProblem) {
      showToast(fileProblem, 'Սխալ')
      return
    }
    setUploadingImage(true)
    try {
      const updated = await updateAboutSettings({
        title: title.trim(),
        description: description.trim(),
        content: buildContentPayload(),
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
      setUploadingImage(false)
    }
  }

  const handleDeleteImage = async () => {
    if (uploadingImage) return
    setUploadingImage(true)
    try {
      await deleteAboutImage()
      setAboutImageUrl(null)
      setHasCustomAboutImage(false)
      void router.invalidate()
      showToast('Նկարը հեռացվեց․ ցուցադրվում է լռելյայն նկարը')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Նկարը հեռացնելու սխալ', 'Սխալ')
    } finally {
      setUploadingImage(false)
    }
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      await updateAboutSettings({
        title: title.trim(),
        description: description.trim(),
        content: buildContentPayload(),
      })
      void router.invalidate()
      showToast('«Մեր մասին» էջի տվյալները պահպանվեցին')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Պահպանման սխալ', 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

  return {
    loading,
    saving,
    previewHeroImage: aboutImageUrl || HERO_PRODUCE_IMAGE,
    hasCustomAboutImage,
    uploadingImage,
    imageInputRef,
    eyebrow,
    setEyebrow,
    title,
    setTitle,
    description,
    setDescription,
    metrics,
    updateMetric,
    philosophyEyebrow,
    setPhilosophyEyebrow,
    philosophyTitle,
    setPhilosophyTitle,
    philosophyDescription,
    setPhilosophyDescription,
    dealCardEyebrow,
    setDealCardEyebrow,
    dealCardTitle,
    setDealCardTitle,
    principles,
    updatePrinciple,
    ctaBadge,
    setCtaBadge,
    ctaTitle,
    setCtaTitle,
    ctaDescription,
    setCtaDescription,
    handleImageChange,
    handleDeleteImage,
    handleSave,
  }
}
