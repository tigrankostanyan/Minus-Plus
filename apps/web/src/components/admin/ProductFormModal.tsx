import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_TEXTAREA_CLASS,
  AdminCheckbox,
  AdminSelect,
} from './AdminFormControls'
import { AdminModal } from './AdminUi'
import { ImageCropEditor } from './ImageCropEditor'
import { AdminRichTextEditor } from './AdminRichTextEditor'
import { buildMediaUrl, getProductImageUrl } from '~/lib/media'
import {
  createProduct,
  deleteAdminImage,
  updateProduct,
  type AdminCategory,
  type AdminProduct,
} from '~/services/adminApi'
import type { ProductBadgeType } from '~/types/shop'
import { useToastActions } from '~/context/ToastContext'
import { flattenSubcategories } from '~/utils/categoryTree'
import { validateImageFile } from '~/utils/imageFile'
import { numberFieldError, stockFieldError, STOCK_INTEGER_MESSAGE } from '~/utils/numberField'

const HY_TO_LAT: Record<string, string> = {
  ա: 'a', բ: 'b', գ: 'g', դ: 'd', ե: 'e', զ: 'z', է: 'e', ը: 'y', թ: 't',
  ժ: 'zh', ի: 'i', լ: 'l', խ: 'kh', ծ: 'ts', կ: 'k', հ: 'h', ձ: 'dz', ղ: 'gh',
  ճ: 'ch', մ: 'm', յ: 'y', ն: 'n', շ: 'sh', ո: 'o', չ: 'ch', պ: 'p', ջ: 'j',
  ռ: 'r', ս: 's', վ: 'v', տ: 't', ր: 'r', ց: 'ts', ւ: 'u', փ: 'p', ք: 'q',
  օ: 'o', ֆ: 'f', և: 'ev',
}

interface ProductSlideDraft {
  key: string
  role: 'main' | 'gallery'
  fileId?: number
  existingUrl: string
  newFile: File | null
  previewUrl: string | null
  dirty: boolean
}

export function slugifyArmenian(input: string): string {
  const lower = input.toLowerCase().trim()
  let out = ''
  for (const ch of lower) {
    if (HY_TO_LAT[ch]) {
      out += HY_TO_LAT[ch]
    } else if (/[a-z0-9]/.test(ch)) {
      out += ch
    } else if (/\s|-|_/.test(ch)) {
      out += '-'
    }
  }
  return out.replace(/-+/g, '-').replace(/^-|-$/g, '')
}

interface ProductFormModalProps {
  open: boolean
  onClose: () => void
  product: AdminProduct | null
  categories: AdminCategory[]
  defaultCategorySlug?: string
  defaultSubcategorySlug?: string
  onSaved: () => void
}

const BADGE_OPTIONS: Array<{ value: '' | ProductBadgeType; label: string; defaultText: string }> = [
  { value: '', label: 'Չկա', defaultText: '' },
  { value: 'hot', label: 'Թեժ', defaultText: 'Թեժ' },
  { value: 'new', label: 'Նոր', defaultText: 'Նոր' },
  { value: 'sale', label: 'Զեղչ', defaultText: 'Զեղչ' },
  { value: 'best', label: 'Լավագույն', defaultText: 'Լավագույն' },
]

function toDatetimeLocalInput(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function addHoursAsLocalInput(hours: number): string {
  return toDatetimeLocalInput(new Date(Date.now() + hours * 3600_000).toISOString())
}

export function ProductFormModal({
  open,
  onClose,
  product,
  categories,
  defaultCategorySlug,
  defaultSubcategorySlug,
  onSaved,
}: ProductFormModalProps) {
  const { showToast } = useToastActions()
  const isEdit = Boolean(product)

  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [slug, setSlug] = useState('')
  const [categorySlug, setCategorySlug] = useState('')
  const [subcategorySlug, setSubcategorySlug] = useState('')
  const [price, setPrice] = useState('')
  const [discountPercent, setDiscountPercent] = useState('')
  const [discountEndsAt, setDiscountEndsAt] = useState('')
  const [unit, setUnit] = useState('1 հատ')
  const [producer, setProducer] = useState('Plus-Minus')
  const [stock, setStock] = useState('20')
  const [isActive, setIsActive] = useState(true)

  const [imageUrl, setImageUrl] = useState('')
  const [slides, setSlides] = useState<ProductSlideDraft[]>([
    {
      key: 'main',
      role: 'main',
      existingUrl: '',
      newFile: null,
      previewUrl: null,
      dirty: false,
    },
  ])
  const [activeSlideKey, setActiveSlideKey] = useState('main')
  const [deletedFileIds, setDeletedFileIds] = useState<number[]>([])
  const [cropDirty, setCropDirty] = useState(false)
  const cropExportRef = useRef<(() => Promise<File | null>) | null>(null)
  const addSlideInputRef = useRef<HTMLInputElement>(null)
  const objectUrlsRef = useRef<string[]>([])

  const [badgeType, setBadgeType] = useState<'' | ProductBadgeType>('')
  const [badgeLabel, setBadgeLabel] = useState('')

  const [description, setDescription] = useState('')
  const [packOptionsText, setPackOptionsText] = useState('')
  const [tagsText, setTagsText] = useState('')

  const [specShelfLife, setSpecShelfLife] = useState('')
  const [specStorage, setSpecStorage] = useState('')
  const [specCalories, setSpecCalories] = useState('')

  const [isPopular, setIsPopular] = useState(false)
  const [isFeatured, setIsFeatured] = useState(false)
  const [isNew, setIsNew] = useState(false)
  const [isTopSelling, setIsTopSelling] = useState(false)
  const [isTrending, setIsTrending] = useState(false)
  const [isDealOfTheDay, setIsDealOfTheDay] = useState(false)
  const [dealEndsAtHours, setDealEndsAtHours] = useState('24')

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const categoriesRef = useRef(categories)
  categoriesRef.current = categories

  useEffect(() => {
    return () => {
      for (const u of objectUrlsRef.current) {
        URL.revokeObjectURL(u)
      }
      objectUrlsRef.current = []
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setError(null)
    setCropDirty(false)
    setDeletedFileIds([])
    for (const u of objectUrlsRef.current) {
      URL.revokeObjectURL(u)
    }
    objectUrlsRef.current = []
    const cats = categoriesRef.current

    if (product) {
      const mainFile = product.files?.find((f) => f.name_used === 'product_img')
      const mainUrl = getProductImageUrl(product.files, 'large') || product.image || ''
      const galleryFiles = (product.files || [])
        .filter((f) => f.name_used === 'product_gallery')
        .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))

      const initialSlides: ProductSlideDraft[] = [
        {
          key: 'main',
          role: 'main',
          fileId: mainFile?.id,
          existingUrl: mainUrl,
          newFile: null,
          previewUrl: null,
          dirty: false,
        },
        ...galleryFiles.map((f, idx) => ({
          key: `gallery-${f.id ?? idx}`,
          role: 'gallery' as const,
          fileId: f.id,
          existingUrl: buildMediaUrl('products', f, 'large') || '',
          newFile: null,
          previewUrl: null,
          dirty: false,
        })),
      ]
      setSlides(initialSlides)
      setActiveSlideKey('main')
      setName(product.name)
      setSku(product.id)
      setSlug(product.slug)
      setCategorySlug(product.category || cats[0]?.slug || '')
      setSubcategorySlug(
        product.subcategory ||
          cats.find((c) => c.slug === product.category)?.subcategories[0]?.slug ||
          '',
      )
      if (product.oldPrice && product.oldPrice > product.price) {
        setPrice(String(product.oldPrice))
        setDiscountPercent(
          String(Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)),
        )
        setDiscountEndsAt(toDatetimeLocalInput(product.discountEndsAt))
      } else {
        setPrice(String(product.price))
        setDiscountPercent('')
        setDiscountEndsAt('')
      }
      setUnit(product.unit || '1 հատ')
      setProducer(product.producer || 'Plus-Minus')
      setStock(String(product.stock ?? 0))
      setIsActive(Boolean(product.isActive))
      setImageUrl(product.image || '')
      setBadgeType(product.badge?.type || '')
      setBadgeLabel(product.badge?.label || '')
      setDescription(product.description || '')
      setPackOptionsText((product.packOptions || []).join(', '))
      setTagsText((product.tags || []).join(', '))
      setSpecShelfLife(product.specs?.shelfLife || '')
      setSpecStorage(product.specs?.storage || '')
      setSpecCalories(product.specs?.calories || '')
      setIsPopular(Boolean(product.isPopular))
      setIsFeatured(Boolean(product.isFeatured))
      setIsNew(Boolean(product.isNew))
      setIsTopSelling(Boolean(product.isTopSelling))
      setIsTrending(Boolean(product.isTrending))
      setIsDealOfTheDay(Boolean(product.isDealOfTheDay))
      setDealEndsAtHours(String(product.dealEndsAtHours ?? 24))
    } else {
      setSlides([
        {
          key: 'main',
          role: 'main',
          existingUrl: '',
          newFile: null,
          previewUrl: null,
          dirty: false,
        },
      ])
      setActiveSlideKey('main')
      const initialCat =
        (defaultCategorySlug
          ? cats.find((c) => c.slug === defaultCategorySlug)
          : undefined) ?? cats[0]
      const flatInitialSubs = flattenSubcategories(initialCat?.subcategories ?? [])
      const initialSub =
        (defaultSubcategorySlug
          ? flatInitialSubs.find((s) => s.slug === defaultSubcategorySlug)
          : undefined) ?? flatInitialSubs[0]
      setName('')
      setSku(`pm-${Date.now().toString(36).slice(-5)}${Math.floor(10 + Math.random() * 89)}`)
      setSlug('')
      setCategorySlug(initialCat?.slug || '')
      setSubcategorySlug(initialSub?.slug || '')
      setPrice('')
      setDiscountPercent('')
      setDiscountEndsAt('')
      setUnit('500 գ')
      setProducer('Plus-Minus')
      setStock('25')
      setIsActive(true)
      setImageUrl('')
      setBadgeType('')
      setBadgeLabel('')
      setDescription('')
      setPackOptionsText('')
      setTagsText('հայկական')
      setSpecShelfLife('')
      setSpecStorage('')
      setSpecCalories('')
      setIsPopular(false)
      setIsFeatured(false)
      setIsNew(true)
      setIsTopSelling(false)
      setIsTrending(false)
      setIsDealOfTheDay(false)
      setDealEndsAtHours('24')
    }
  }, [open, product, defaultCategorySlug, defaultSubcategorySlug])

  const selectedCategory = categories.find((c) => c.slug === categorySlug)
  const subcategories = flattenSubcategories(selectedCategory?.subcategories ?? [])

  const activeSlide = slides.find((s) => s.key === activeSlideKey) ?? slides[0]
  const activeSourceUrl =
    activeSlide?.previewUrl ||
    activeSlide?.existingUrl ||
    (activeSlide?.role === 'main' ? imageUrl : '')

  const bakeCurrentSlideCrop = async (): Promise<ProductSlideDraft[]> => {
    if (!cropDirty || !cropExportRef.current || !activeSlide) return slides
    const cropped = await cropExportRef.current()
    if (!cropped) return slides
    const previewUrl = URL.createObjectURL(cropped)
    objectUrlsRef.current.push(previewUrl)
    const updated = slides.map((s) =>
      s.key === activeSlide.key
        ? { ...s, newFile: cropped, previewUrl, dirty: false }
        : s,
    )
    setSlides(updated)
    setCropDirty(false)
    return updated
  }

  const handleSelectSlide = async (targetKey: string) => {
    if (targetKey === activeSlideKey) return
    await bakeCurrentSlideCrop()
    setActiveSlideKey(targetKey)
    setCropDirty(false)
  }

  const handleActiveFileSelected = (file: File) => {
    if (!activeSlide) return
    const previewUrl = URL.createObjectURL(file)
    objectUrlsRef.current.push(previewUrl)
    setSlides((prev) =>
      prev.map((s) =>
        s.key === activeSlide.key
          ? { ...s, newFile: file, previewUrl, dirty: false }
          : s,
      ),
    )
    setCropDirty(false)
  }

  const priceError = numberFieldError(price, { min: 0, label: 'Գին' })
  const discountError = numberFieldError(discountPercent, { min: 0, max: 99, label: 'Զեղչ' })
  const stockError = stockFieldError(stock)

  const handleAddGallerySlides = (e: ChangeEvent<HTMLInputElement>) => {
    let files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return
    const rejected = files.map(validateImageFile).find(Boolean)
    if (rejected) showToast(rejected, 'Սխալ')
    files = files.filter((f) => !validateImageFile(f))
    if (files.length === 0) return
    const newDrafts: ProductSlideDraft[] = files.map((file, idx) => {
      const previewUrl = URL.createObjectURL(file)
      objectUrlsRef.current.push(previewUrl)
      return {
        key: `new-${Date.now()}-${idx}`,
        role: 'gallery',
        existingUrl: '',
        newFile: file,
        previewUrl,
        dirty: false,
      }
    })
    setSlides((prev) => [...prev, ...newDrafts])
    setActiveSlideKey(newDrafts[0].key)
    setCropDirty(false)
  }

  const handleRemoveSlide = (slide: ProductSlideDraft) => {
    if (slide.role === 'main') {
      if (slide.fileId) {
        setDeletedFileIds((prev) =>
          prev.includes(slide.fileId!) ? prev : [...prev, slide.fileId!],
        )
      }
      setSlides((prev) =>
        prev.map((s) =>
          s.key === slide.key
            ? { ...s, fileId: undefined, existingUrl: '', newFile: null, previewUrl: null, dirty: false }
            : s,
        ),
      )
      setImageUrl('')
      setCropDirty(false)
      return
    }
    if (slide.fileId) {
      setDeletedFileIds((prev) =>
        prev.includes(slide.fileId!) ? prev : [...prev, slide.fileId!],
      )
    }
    setSlides((prev) => {
      const next = prev.filter((s) => s.key !== slide.key)
      if (activeSlideKey === slide.key && next[0]) {
        setActiveSlideKey(next[0].key)
      }
      return next
    })
    setCropDirty(false)
  }

  const handleNameChange = (nextName: string) => {
    setName(nextName)
  }

  const parsedBasePrice = Number(price)
  const parsedDiscount =
    discountPercent.trim() !== '' ? Number(discountPercent) : 0
  const hasValidDiscount =
    Number.isFinite(parsedBasePrice) &&
    parsedBasePrice > 0 &&
    Number.isFinite(parsedDiscount) &&
    parsedDiscount > 0 &&
    parsedDiscount < 100
  const calculatedOldPrice = hasValidDiscount ? Math.round(parsedBasePrice) : null
  const calculatedFinalPrice = hasValidDiscount
    ? Math.round(parsedBasePrice * (1 - parsedDiscount / 100))
    : Number.isFinite(parsedBasePrice) && parsedBasePrice >= 0
      ? Math.round(parsedBasePrice)
      : 0

  const handleCategoryChange = (nextCatSlug: string) => {
    setCategorySlug(nextCatSlug)
    const cat = categories.find((c) => c.slug === nextCatSlug)
    setSubcategorySlug(cat?.subcategories[0]?.slug || '')
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return

    const trimmedName = name.trim()
    const trimmedSku = (
      sku.trim() || `pm-${Date.now().toString(36).slice(-5)}${Math.floor(10 + Math.random() * 89)}`
    ).trim()
    const baseSlug = slugifyArmenian(trimmedName)
    const trimmedSlug = (
      isEdit && slug.trim()
        ? slug.trim()
        : `${baseSlug}-${trimmedSku.replace(/^pm-/, '')}`
    ).trim()
    if (stockFieldError(stock)) {
      showToast(STOCK_INTEGER_MESSAGE, 'Սխալ')
      return
    }
    const numericBasePrice = Number(price)
    const numericDiscount = discountPercent.trim() !== '' ? Number(discountPercent) : 0

    if (!trimmedName) {
      setError('Ապրանքի անվանումը պարտադիր է')
      return
    }
    if (!Number.isFinite(numericBasePrice) || numericBasePrice < 0) {
      setError('Մուտքագրեք վավեր գին')
      return
    }
    if (
      discountPercent.trim() !== '' &&
      (!Number.isFinite(numericDiscount) || numericDiscount < 0 || numericDiscount >= 100)
    ) {
      setError('Զեղչը պետք է լինի 0-ից 99% սահմաններում')
      return
    }
    const finalOldPrice =
      numericDiscount > 0 ? Math.round(numericBasePrice) : null
    const finalPrice =
      numericDiscount > 0
        ? Math.round(numericBasePrice * (1 - numericDiscount / 100))
        : Math.round(numericBasePrice)
    let serializedDiscountEndsAt: string | null = null
    if (numericDiscount > 0 && discountEndsAt.trim()) {
      const parsedEnd = new Date(discountEndsAt)
      if (Number.isNaN(parsedEnd.getTime())) {
        setError('Մուտքագրեք զեղչի գործողության վավեր ժամկետ')
        return
      }
      serializedDiscountEndsAt = parsedEnd.toISOString()
    }
    if (!categorySlug) {
      setError('Ընտրեք կատեգորիան')
      return
    }
    if (subcategories.length > 0 && !subcategorySlug) {
      setError('Ընտրեք ենթակատեգորիան')
      return
    }

    const packOptions = packOptionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const badge = badgeType
      ? { type: badgeType, label: badgeLabel.trim() || badgeType }
      : null
    const specs = {
      weight: unit.trim() || '1 հատ',
      origin: product?.specs?.origin || 'Հայաստան',
      shelfLife: specShelfLife.trim(),
      storage: specStorage.trim(),
      ...(specCalories.trim() ? { calories: specCalories.trim() } : {}),
    }

    setError(null)
    setSaving(true)

    try {
      const finalSlides = await bakeCurrentSlideCrop()
      const mainSlide = finalSlides.find((s) => s.role === 'main')
      const gallerySlides = finalSlides.filter((s) => s.role === 'gallery')

      const toDelete = [...deletedFileIds]
      for (const gs of gallerySlides) {
        if (gs.fileId && gs.newFile && !toDelete.includes(gs.fileId)) {
          toDelete.push(gs.fileId)
        }
      }
      if (toDelete.length > 0) {
        await Promise.all(toDelete.map((id) => deleteAdminImage(id)))
      }

      const mainUpload = mainSlide?.newFile ?? null
      const galleryUploads = gallerySlides
        .map((s) => s.newFile)
        .filter((f): f is File => Boolean(f))

      if (mainUpload || galleryUploads.length > 0) {
        const fd = new FormData()
        fd.append('sku', trimmedSku)
        fd.append('slug', trimmedSlug)
        fd.append('name', trimmedName)
        fd.append('category', categorySlug)
        fd.append('subcategory', subcategories.length > 0 ? subcategorySlug : '')
        fd.append('price', String(finalPrice))
        fd.append('oldPrice', finalOldPrice !== null ? String(finalOldPrice) : '')
        fd.append('discountEndsAt', serializedDiscountEndsAt ?? '')
        fd.append('unit', unit.trim() || '1 հատ')
        fd.append('producer', producer.trim() || 'Plus-Minus')
        fd.append('stock', String(Math.max(0, Math.trunc(Number(stock) || 0))))
        fd.append('isActive', String(isActive))
        fd.append('image', imageUrl.trim())
        fd.append('description', description.trim())
        fd.append('badge', badge ? JSON.stringify(badge) : '')
        fd.append('specs', JSON.stringify(specs))
        fd.append('packOptions', JSON.stringify(packOptions))
        fd.append('tags', JSON.stringify(tags))
        fd.append('isPopular', String(isPopular))
        fd.append('isFeatured', String(isFeatured))
        fd.append('isNew', String(isNew))
        fd.append('isTopSelling', String(isTopSelling))
        fd.append('isTrending', String(isTrending))
        fd.append('isDealOfTheDay', String(isDealOfTheDay))
        fd.append('dealEndsAtHours', String(Math.max(1, parseInt(dealEndsAtHours, 10) || 24)))
        if (mainUpload) {
          fd.append('product_img', mainUpload)
        }
        for (const gFile of galleryUploads) {
          fd.append('product_gallery', gFile)
        }

        if (product) {
          await updateProduct(product.dbId, fd)
        } else {
          await createProduct(fd)
        }
      } else {
        const payload = {
          sku: trimmedSku,
          slug: trimmedSlug,
          name: trimmedName,
          category: categorySlug,
          subcategory: subcategories.length > 0 ? subcategorySlug : '',
          price: finalPrice,
          oldPrice: finalOldPrice,
          discountEndsAt: serializedDiscountEndsAt,
          unit: unit.trim() || '1 հատ',
          producer: producer.trim() || 'Plus-Minus',
          stock: Math.max(0, Math.trunc(Number(stock) || 0)),
          isActive,
          image: imageUrl.trim() || null,
          badge,
          description: description.trim(),
          specs,
          packOptions,
          tags,
          isPopular,
          isFeatured,
          isNew,
          isTopSelling,
          isTrending,
          isDealOfTheDay,
          dealEndsAtHours: Math.max(1, parseInt(dealEndsAtHours, 10) || 24),
        }

        if (product) {
          await updateProduct(product.dbId, payload)
        } else {
          await createProduct(payload)
        }
      }

      showToast(
        product ? 'Հաջողությամբ թարմացվեց' : 'Հաջողությամբ ավելացվեց',
        product ? 'Հաջողությամբ թարմացվեց' : 'Հաջողությամբ ավելացվեց',
        product ? 'update' : 'success',
      )
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց պահպանել ապրանքը')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={saving}
      title={isEdit ? 'Խմբագրել ապրանքը' : 'Նոր ապրանք'}
      subtitle="Լրացրեք ապրանքի հիմնական տվյալները, գինը և պահեստի մնացորդը"
      maxWidth="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
          >
            Չեղարկել
          </button>
          <button
            type="submit"
            form="product-form"
            disabled={saving}
            className="rounded-lg bg-[#10B468] px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            {saving ? 'Պահպանվում է...' : isEdit ? 'Պահպանել փոփոխությունները' : 'Ստեղծել ապրանք'}
          </button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={ADMIN_LABEL_CLASS}>
              Ապրանքի անվանում *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Օր․ «Մարիաննա» թթվասեր 20%"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div>
            <span className={ADMIN_LABEL_CLASS}>
              Կատեգորիա *
            </span>
            <AdminSelect
              value={categorySlug}
              onChange={handleCategoryChange}
              ariaLabel="Կատեգորիա"
              placeholder="Ընտրեք կատեգորիան"
              options={categories.map((cat) => ({
                value: cat.slug,
                label: cat.name,
              }))}
            />
          </div>

          <div>
            <span className={ADMIN_LABEL_CLASS}>
              Ենթակատեգորիա{subcategories.length > 0 ? ' *' : ''}
            </span>
            <AdminSelect
              value={subcategories.length > 0 ? subcategorySlug : ''}
              onChange={setSubcategorySlug}
              ariaLabel="Ենթակատեգորիա"
              placeholder={
                subcategories.length === 0
                  ? 'Ենթակատեգորիաներ չկան'
                  : 'Ընտրեք ենթակատեգորիան'
              }
              disabled={subcategories.length === 0}
              options={subcategories.map((sub) => ({
                value: sub.slug,
                label: sub.parentSubcategory
                  ? `${sub.parentSubcategory.name} › ${sub.name}`
                  : sub.name,
              }))}
            />
          </div>

          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Գին (֏) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="680"
              aria-invalid={Boolean(priceError)}
              className={ADMIN_INPUT_CLASS}
            />
            {priceError && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
                {priceError}
              </p>
            )}
          </div>

          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Զեղչ (%)
            </label>
            <input
              type="number"
              min={0}
              max={99}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              placeholder="0"
              aria-invalid={Boolean(discountError)}
              className={ADMIN_INPUT_CLASS}
            />
            {discountError && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
                {discountError}
              </p>
            )}
          </div>

          {hasValidDiscount && calculatedOldPrice !== null && (
            <>
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3.5 py-2 text-xs">
                <span className="font-medium text-[#374151]">
                  Հին գին՝{' '}
                  <span className="font-semibold text-[#6B7280] line-through">
                    {calculatedOldPrice.toLocaleString('hy-AM')} ֏
                  </span>
                </span>
                <span className="font-bold text-[#0E9F5A]">
                  Զեղչված գին՝ {calculatedFinalPrice.toLocaleString('hy-AM')} ֏ (-
                  {Math.round(parsedDiscount)}%)
                </span>
              </div>

              <div className="sm:col-span-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#374151]">
                    Զեղչի գործողության ժամկետ (մինչև)
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: '24 ժամ', hours: 24 },
                      { label: '3 օր', hours: 72 },
                      { label: '7 օր', hours: 168 },
                    ].map((preset) => (
                      <button
                        key={preset.hours}
                        type="button"
                        onClick={() => setDiscountEndsAt(addHoursAsLocalInput(preset.hours))}
                        className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#374151] transition-colors hover:border-[#10B468] hover:text-[#0E9F5A]"
                      >
                        {preset.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setDiscountEndsAt('')}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        !discountEndsAt
                          ? 'border-[#10B468] bg-[#F3FDF8] text-[#0E9F5A]'
                          : 'border-[#D1D5DB] bg-white text-[#6B7280] hover:text-[#1A2433]'
                      }`}
                    >
                      Անժամկետ
                    </button>
                  </div>
                </div>
                <input
                  type="datetime-local"
                  value={discountEndsAt}
                  onChange={(e) => setDiscountEndsAt(e.target.value)}
                  className={`${ADMIN_INPUT_CLASS} mt-2 bg-white`}
                />
                <p className="mt-1.5 text-[11px] text-[#6B7280]">
                  {discountEndsAt
                    ? 'Ժամկետը լրանալուց հետո զեղչը ավտոմատ կանջատվի, և կգործի հիմնական գինը։'
                    : 'Դատարկ թողնելու դեպքում զեղչը կգործի անժամկետ։'}
                </p>
              </div>
            </>
          )}

          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Միավոր / Քաշ
            </label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="400 գ"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Պահեստի մնացորդ (հատ)
            </label>
            <input
              type="number"
              min={0}
              step={1}
              value={stock}
              onChange={(e) => {
                e.currentTarget.setCustomValidity('')
                setStock(e.target.value)
              }}
              onInvalid={(e) => e.currentTarget.setCustomValidity(STOCK_INTEGER_MESSAGE)}
              aria-invalid={Boolean(stockError)}
              className={ADMIN_INPUT_CLASS}
            />
            {stockError && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
                {stockError}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <div className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
              <AdminCheckbox
                variant="switch"
                checked={isActive}
                onChange={setIsActive}
                label="Ակտիվ է (ցուցադրվում է կայքում)"
                className="w-full"
              />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <span className={ADMIN_LABEL_CLASS}>Ապրանքի նկարներ (սլայդ)</span>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <ImageCropEditor
                label=""
                aspectRatio={1}
                outputWidth={800}
                outputHeight={800}
                maxFrameWidthClass="max-w-[290px]"
                sourceUrl={activeSourceUrl}
                onFileSelected={handleActiveFileSelected}
                selectedFileName={activeSlide?.newFile?.name}
                onTransformChange={setCropDirty}
                exportRef={cropExportRef}
              />
            </div>

            <div className="flex shrink-0 flex-row flex-wrap gap-2.5 sm:w-[80px] sm:flex-col">
              {slides.map((s, idx) => {
                const thumbSrc =
                  s.previewUrl || s.existingUrl || (s.role === 'main' ? imageUrl : '')
                const isSelected = s.key === activeSlide?.key
                return (
                  <div
                    key={s.key}
                    className={`group/thumb relative h-16 w-16 overflow-hidden rounded-lg border bg-[#F8FAFC] transition-all ${
                      isSelected
                        ? 'border-[#10B468] ring-2 ring-[#10B468]/25'
                        : 'border-[#E5E7EB] hover:border-[#A8EDCC]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleSelectSlide(s.key)}
                      className="h-full w-full"
                      title={s.role === 'main' ? 'Հիմնական նկար' : `Սլայդ ${idx + 1}`}
                    >
                      {thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt={`Սլայդ ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-[11px] font-bold text-[#94A3B8]">
                          {idx + 1}
                        </span>
                      )}
                    </button>
                    {(s.role === 'gallery' || thumbSrc) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleRemoveSlide(s)
                        }}
                        aria-label="Ջնջել նկարը"
                        title="Ջնջել նկարը"
                        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-md bg-white/90 text-rose-600 opacity-0 shadow-xs transition-opacity group-hover/thumb:opacity-100 hover:bg-rose-50 max-sm:opacity-95"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )
              })}

              <input
                ref={addSlideInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleAddGallerySlides}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => addSlideInputRef.current?.click()}
                title="Ավելացնել սլայդ նկար"
                className="flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1]"
              >
                <Plus className="h-4 w-4" />
                <span className="text-[10px] font-bold">Սլայդ</span>
              </button>
            </div>
          </div>

          {activeSlide?.role === 'main' && (
            <div>
              <input
                type="text"
                inputMode="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Կամ տեղադրեք հիմնական նկարի հղում (https://... կամ /images/...)"
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className={ADMIN_LABEL_CLASS}>
              Պիտակ (Badge)
            </span>
            <AdminSelect
              value={badgeType}
              ariaLabel="Պիտակ"
              onChange={(val) => {
                const nextType = val as '' | ProductBadgeType
                setBadgeType(nextType)
                const opt = BADGE_OPTIONS.find((b) => b.value === nextType)
                if (opt) setBadgeLabel(opt.defaultText)
              }}
              options={BADGE_OPTIONS.map((opt) => ({
                value: opt.value,
                label: opt.label,
              }))}
            />
          </div>

          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Պիտակի տեքստ
            </label>
            <input
              type="text"
              disabled={!badgeType}
              value={badgeLabel}
              onChange={(e) => setBadgeLabel(e.target.value)}
              placeholder="Օր․ -15% կամ Թեժ"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Փաթեթավորման տարբերակներ (ստորակետով)
            </label>
            <input
              type="text"
              value={packOptionsText}
              onChange={(e) => setPackOptionsText(e.target.value)}
              placeholder="200 գ, 400 գ, 800 գ"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Թեգեր (ստորակետով)
            </label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="հայկական, օրգանական, առանց-շաքարի"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label className={ADMIN_LABEL_CLASS}>
            Նկարագրություն
          </label>
          <AdminRichTextEditor
            value={description}
            onChange={setDescription}
            placeholder="Ապրանքի համառոտ նկարագրությունը..."
          />
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]/80 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#334155]">
              Գլխավոր էջի բաժիններ (որտեղ ցուցադրվի ապրանքը)
            </p>
            <span className="text-[11px] font-medium text-[#64748B]">
              «Թրենդային» և «Վերջերս ավելացված» բաժինները ավտոմատ են
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {[
              {
                label: 'Պահանջված ապրանքներ',
                hint: 'Գլխավոր էջի «Պահանջված» բաժնում',
                checked: isPopular,
                set: setIsPopular,
              },
              {
                label: 'Ընտրված / Առաջարկվող',
                hint: '«Ընտրված» և «Հատուկ առաջարկներ» բաժնում',
                checked: isFeatured,
                set: setIsFeatured,
              },
              {
                label: 'Ամենավաճառվող',
                hint: '«Ամենավաճառվող» ապրանքների ցանկում',
                checked: isTopSelling,
                set: setIsTopSelling,
              },
              {
                label: 'Օրվա առաջարկ',
                hint: '«Օրվա առաջարկներ» հատուկ բաժնում',
                checked: isDealOfTheDay,
                set: setIsDealOfTheDay,
              },
            ].map((flag) => (
              <div
                key={flag.label}
                className={`rounded-lg border px-3 py-2.5 transition-colors ${
                  flag.checked
                    ? 'border-[#A8EDCC] bg-[#F3FDF8]'
                    : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                }`}
              >
                <AdminCheckbox
                  checked={flag.checked}
                  onChange={flag.set}
                  label={flag.label}
                />
                <p className="mt-1 pl-6 text-[11px] text-[#64748B]">{flag.hint}</p>
              </div>
            ))}
          </div>
          {isDealOfTheDay && (
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-[#A8EDCC] bg-white px-3.5 py-2.5">
              <label className="text-xs font-semibold text-[#334155]">
                Օրվա առաջարկի տևողությունը (ժամ)՝
              </label>
              <input
                type="number"
                min={1}
                max={720}
                value={dealEndsAtHours}
                onChange={(e) => setDealEndsAtHours(e.target.value)}
                className="w-24 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#1A2433] outline-none focus:border-[#10B468]"
              />
              <span className="text-[11px] text-[#64748B]">
                Կարող եք նաև խմբագրել «Զեղչեր և ակցիաներ → Օրվա առաջարկներ» բաժնում
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-[#64748B]">
              Պիտանելիություն
            </label>
            <input
              type="text"
              value={specShelfLife}
              onChange={(e) => setSpecShelfLife(e.target.value)}
              placeholder="10 օր"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-[#64748B]">
              Պահպանում
            </label>
            <input
              type="text"
              value={specStorage}
              onChange={(e) => setSpecStorage(e.target.value)}
              placeholder="+2°C..+6°C"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
        </div>

        {error && (
          <p className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </form>
    </AdminModal>
  )
}
