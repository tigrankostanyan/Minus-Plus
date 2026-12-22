import { useEffect, useRef, useState, type FormEvent } from 'react'
import { numberFieldError } from '~/utils/numberField'
import { useToastActions } from '~/context/ToastContext'
import {
  getDealImageUrl,
  getHeroSlideImageUrl,
  getProductImageUrl,
  getPromoBannerImageUrl,
} from '~/lib/media'
import {
  createDeal,
  createHeroSlide,
  createPromoBanner,
  getAdminProductsPage,
  updateDeal,
  updateHeroSlide,
  updatePromoBanner,
  type AdminCategory,
  type AdminDeal,
  type AdminHeroSlide,
  type AdminProduct,
  type AdminPromoBanner,
} from '~/services/adminApi'
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  AdminCheckbox,
  AdminSelect,
} from './AdminFormControls'
import { AdminModal, ImageUploadField } from './AdminUi'
import { ImageCropEditor } from './ImageCropEditor'
import { invalidateStorefrontCaches } from '~/services/productService'

/* ─────────────────────────── Deal Modal ─────────────────────────── */

function toDatetimeLocalValue(isoOrOffsetHours?: string | number | null): string {
  let d: Date
  if (typeof isoOrOffsetHours === 'string' && isoOrOffsetHours) {
    const parsed = new Date(isoOrOffsetHours)
    d = Number.isNaN(parsed.getTime()) ? new Date(Date.now() + 7 * 24 * 3600_000) : parsed
  } else if (typeof isoOrOffsetHours === 'number' && Number.isFinite(isoOrOffsetHours)) {
    d = new Date(Date.now() + isoOrOffsetHours * 3600_000)
  } else {
    d = new Date(Date.now() + 7 * 24 * 3600_000)
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function DealModal({
  open,
  onClose,
  deal,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  deal: AdminDeal | null
  onSaved: () => void
}) {
  const { showToast } = useToastActions()
  const isEdit = Boolean(deal)

  const [productOptions, setProductOptions] = useState<AdminProduct[]>([])
  const [productSearch, setProductSearch] = useState('')
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [selectedProductLabel, setSelectedProductLabel] = useState('')

  const [code, setCode] = useState('')
  const [productId, setProductId] = useState('')
  const [name, setName] = useState('')
  const [producer, setProducer] = useState('Plus-Minus')
  const [basePrice, setBasePrice] = useState<number>(0)
  const [discountPercent, setDiscountPercent] = useState('15')
  const [endsAtInput, setEndsAtInput] = useState(() => toDatetimeLocalValue())
  const [imageUrl, setImageUrl] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [isActive, setIsActive] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setImageFile(null)
    setPreview(null)
    setProductSearch('')
    if (deal) {
      setCode(deal.id)
      setProductId(deal.productId)
      setSelectedProductLabel(deal.name || deal.productId)
      setName(deal.name)
      setProducer(deal.producer || 'Plus-Minus')
      const orig = deal.oldPrice > 0 ? deal.oldPrice : deal.price
      setBasePrice(orig)
      const pct =
        orig > 0 && deal.price < orig
          ? Math.round(((orig - deal.price) / orig) * 100)
          : 0
      setDiscountPercent(String(pct))
      setEndsAtInput(toDatetimeLocalValue(deal.endsAt || deal.endsAtOffsetHours))
      setImageUrl(deal.image || '')
      setIsActive(Boolean(deal.isActive))
    } else {
      setCode(`deal-${Date.now().toString(36).slice(-4)}${Math.floor(10 + Math.random() * 89)}`)
      setProductId('')
      setSelectedProductLabel('')
      setName('')
      setProducer('Plus-Minus')
      setBasePrice(0)
      setDiscountPercent('15')
      setEndsAtInput(toDatetimeLocalValue())
      setImageUrl('')
      setIsActive(true)
    }
  }, [open, deal])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setLoadingProducts(true)
      try {
        const res = await getAdminProductsPage({
          q: productSearch.trim() || undefined,
          page: 1,
          limit: 15,
          fields: 'card',
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        setProductOptions(res.products)
        if (!deal && res.products[0]) {
          setProductId((prev) => {
            if (prev) return prev
            const first = res.products[0]
            setSelectedProductLabel(first.name)
            setName(first.name)
            setProducer(first.producer || 'Plus-Minus')
            const orig = first.oldPrice && first.oldPrice > first.price ? first.oldPrice : first.price
            setBasePrice(orig)
            setImageUrl(getProductImageUrl(first.files, 'large') || first.image || '')
            return first.id
          })
        }
      } catch {
        // Ignore aborted or transient search errors
      } finally {
        if (!controller.signal.aborted) {
          setLoadingProducts(false)
        }
      }
    }, productSearch ? 220 : 0)

    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [open, isEdit, productSearch, deal])

  useEffect(() => {
    if (!imageFile) {
      setPreview(null)
      return
    }
    const u = URL.createObjectURL(imageFile)
    setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [imageFile])

  const handleSelectProduct = (sku: string) => {
    setProductId(sku)
    const p = productOptions.find((x) => x.id === sku)
    if (p) {
      setSelectedProductLabel(p.name)
      setName(p.name)
      setProducer(p.producer || 'Plus-Minus')
      const orig = p.oldPrice && p.oldPrice > p.price ? p.oldPrice : p.price
      setBasePrice(orig)
      if (!imageFile) {
        setImageUrl(getProductImageUrl(p.files, 'large') || p.image || '')
      }
    }
  }

  const parsedDiscount = discountPercent.trim() !== '' ? Number(discountPercent) : 0
  const validDiscount =
    Number.isFinite(parsedDiscount) && parsedDiscount > 0 && parsedDiscount < 100
  const calculatedOldPrice = Math.round(basePrice)
  const calculatedPrice = validDiscount
    ? Math.round(basePrice * (1 - parsedDiscount / 100))
    : calculatedOldPrice

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    if (!productId || !name.trim()) {
      setError('Ընտրեք ապրանքը')
      return
    }
    if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || parsedDiscount >= 100) {
      setError('Զեղչը պետք է լինի 0-ից 99% սահմաններում')
      return
    }
    const parsedEnd = new Date(endsAtInput)
    if (!endsAtInput || Number.isNaN(parsedEnd.getTime())) {
      setError('Ընտրեք վավեր ավարտի ամսաթիվ')
      return
    }

    setSaving(true)
    setError(null)
    try {
      const endsAtIso = parsedEnd.toISOString()
      if (deal) {
        await updateDeal(deal.dbId, {
          price: calculatedPrice,
          oldPrice: calculatedOldPrice,
          endsAt: endsAtIso,
          isActive,
        })
      } else if (imageFile) {
        const fd = new FormData()
        fd.append('code', code.trim())
        fd.append('productId', productId)
        fd.append('name', name.trim())
        fd.append('producer', producer.trim() || 'Plus-Minus')
        fd.append('price', String(calculatedPrice))
        fd.append('oldPrice', String(calculatedOldPrice))
        fd.append('endsAt', endsAtIso)
        fd.append('image', imageUrl.trim())
        fd.append('isActive', String(isActive))
        fd.append('deal_img', imageFile)
        await createDeal(fd)
      } else {
        const payload = {
          code: code.trim(),
          productId,
          name: name.trim(),
          producer: producer.trim() || 'Plus-Minus',
          price: calculatedPrice,
          oldPrice: calculatedOldPrice,
          endsAt: endsAtIso,
          image: imageUrl.trim(),
          isActive,
        }
        await createDeal(payload)
      }
      showToast(deal ? 'Օրվա առաջարկը թարմացվեց' : 'Նոր առաջարկը ավելացվեց')
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց պահպանել առաջարկը')
    } finally {
      setSaving(false)
    }
  }

  const existingImg = deal ? getDealImageUrl(deal.files, 'large') || deal.image : ''

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={saving}
      title={isEdit ? 'Խմբագրել օրվա առաջարկը' : 'Նոր օրվա առաջարկ'}
      subtitle={
        isEdit
          ? 'Փոխեք զեղչի տոկոսը, ժամկետը և ակտիվության կարգավիճակը'
          : 'Ընտրեք ապրանքը, զեղչի տոկոսը և գործողության ժամկետը'
      }
      maxWidth="max-w-xl"
      footer={
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] disabled:opacity-50"
          >
            Չեղարկել
          </button>
          <button
            type="submit"
            form="deal-form"
            disabled={saving}
            className="rounded-lg bg-[#10B468] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            {saving ? 'Պահպանվում է...' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="deal-form" onSubmit={handleSubmit} className="space-y-4">
        {isEdit ? (
          <div className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
            {existingImg && (
              <img
                src={existingImg}
                alt={name}
                className="h-11 w-11 shrink-0 rounded-lg border border-[#E5E7EB] bg-white object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#64748B]">Ապրանք</p>
              <p className="truncate text-sm font-bold text-[#1A2433]">{name}</p>
            </div>
          </div>
        ) : (
          <div>
            <span className={ADMIN_LABEL_CLASS}>
              Ապրանք *
            </span>
            <AdminSelect
              searchable
              value={productId}
              selectedLabel={selectedProductLabel}
              onSearchChange={setProductSearch}
              loading={loadingProducts}
              onChange={handleSelectProduct}
              ariaLabel="Ապրանք"
              placeholder="Որոնել կամ ընտրել ապրանքը"
              options={productOptions.map((p) => ({
                value: p.id,
                label: p.name,
                hint: `${p.price.toLocaleString('hy-AM')} ֏`,
              }))}
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Զեղչ (%) *
            </label>
            <input
              type="number"
              required
              min={0}
              max={99}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              placeholder="20"
              aria-invalid={Boolean(numberFieldError(discountPercent, { min: 0, max: 99, label: 'Զեղչ' }))}
              className={ADMIN_INPUT_CLASS}
            />
            {numberFieldError(discountPercent, { min: 0, max: 99, label: 'Զեղչ' }) && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
                {numberFieldError(discountPercent, { min: 0, max: 99, label: 'Զեղչ' })}
              </p>
            )}
          </div>
          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Գործում է մինչև *
            </label>
            <input
              type="datetime-local"
              required
              value={endsAtInput}
              onChange={(e) => setEndsAtInput(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
        </div>

        {basePrice > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3.5 py-2.5 text-xs">
            <span className="font-medium text-[#374151]">
              Հին գին՝{' '}
              <span className={validDiscount ? 'font-semibold text-[#6B7280] line-through' : 'font-bold text-[#1A2433]'}>
                {calculatedOldPrice.toLocaleString('hy-AM')} ֏
              </span>
            </span>
            <span className="font-bold text-[#0E9F5A]">
              Ակցիայի գին՝ {calculatedPrice.toLocaleString('hy-AM')} ֏
              {validDiscount ? ` (-${Math.round(parsedDiscount)}%)` : ''}
            </span>
          </div>
        )}

        {!isEdit && (
          <ImageUploadField
            label="Նկար"
            previewUrl={preview || imageUrl || existingImg}
            imageUrl={imageUrl}
            onImageUrlChange={setImageUrl}
            onFileChange={setImageFile}
            onClearFile={() => setImageFile(null)}
            selectedFileName={imageFile?.name}
          />
        )}

        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
          <AdminCheckbox
            variant="switch"
            checked={isActive}
            onChange={setIsActive}
            label="Ակտիվ է"
          />
        </div>

        {error && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </form>
    </AdminModal>
  )
}

/* ─────────────────────────── Promo Banner Modal ─────────────────────────── */

export function PromoBannerModal({
  open,
  onClose,
  banner,
  categories,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  banner: AdminPromoBanner | null
  categories: AdminCategory[]
  onSaved: () => void
}) {
  const { showToast } = useToastActions()
  const [category, setCategory] = useState('fruits')
  const [imageUrl, setImageUrl] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [isActive, setIsActive] = useState(true)
  const [cropDirty, setCropDirty] = useState(false)
  const cropExportRef = useRef<(() => Promise<File | null>) | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const categoriesRef = useRef(categories)
  categoriesRef.current = categories

  useEffect(() => {
    if (!open) return
    setError(null)
    setImageFile(null)
    setPreview(null)
    setCropDirty(false)
    if (banner) {
      setCategory(banner.category || categoriesRef.current[0]?.slug || 'fruits')
      setImageUrl(banner.image || '')
      setIsActive(Boolean(banner.isActive))
    } else {
      setCategory(categoriesRef.current[0]?.slug || 'fruits')
      setImageUrl('')
      setIsActive(true)
    }
  }, [open, banner])

  useEffect(() => {
    if (!imageFile) {
      setPreview(null)
      return
    }
    const u = URL.createObjectURL(imageFile)
    setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [imageFile])

  const existingImg = banner ? getPromoBannerImageUrl(banner.files, 'large') || banner.image : ''
  const activeSourceUrl = preview || existingImg

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    if (!category || !activeSourceUrl) {
      setError('Ընտրեք կատեգորիան և ավելացրեք նկար')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const code =
        banner?.id ||
        `promo-${Date.now().toString(36).slice(-4)}${Math.floor(10 + Math.random() * 89)}`

      let fileToUpload: File | null = imageFile
      if ((imageFile || cropDirty) && cropExportRef.current) {
        try {
          const cropped = await cropExportRef.current()
          if (cropped) fileToUpload = cropped
        } catch (cropErr) {
          if (cropDirty && !imageFile) {
            throw cropErr instanceof Error
              ? cropErr
              : new Error('Չհաջողվեց կտրել նկարը․ փորձեք վերբեռնել համակարգչից')
          }
        }
      }

      if (fileToUpload) {
        const fd = new FormData()
        fd.append('code', code)
        fd.append('title', banner?.title || '')
        fd.append('ctaLabel', banner?.ctaLabel || '')
        fd.append('category', category)
        fd.append('bgColor', banner?.bgColor || '#F0ECE3')
        fd.append('image', imageUrl.trim())
        fd.append('placement', banner?.placement || 'promo_row')
        fd.append('isActive', String(isActive))
        fd.append('promo_banner_img', fileToUpload)
        if (banner) await updatePromoBanner(banner.dbId, fd)
        else await createPromoBanner(fd)
      } else {
        const payload = {
          code,
          title: banner?.title || '',
          ctaLabel: banner?.ctaLabel || '',
          category,
          bgColor: banner?.bgColor || '#F0ECE3',
          image: imageUrl.trim(),
          placement: banner?.placement || 'promo_row',
          isActive,
        }
        if (banner) await updatePromoBanner(banner.dbId, payload)
        else await createPromoBanner(payload)
      }
      invalidateStorefrontCaches()
      showToast(banner ? 'Պրոմո բանները թարմացվեց' : 'Նոր բանները ավելացվեց')
      onSaved()
      onClose()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Չհաջողվեց պահպանել բանները'
      setError(msg)
      showToast(msg, 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={saving}
      title={banner ? 'Խմբագրել պրոմո բանները' : 'Նոր պրոմո բաններ'}
      maxWidth="max-w-xl"
      footer={
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] disabled:opacity-50"
          >
            Չեղարկել
          </button>
          <button
            type="submit"
            form="promo-banner-form"
            disabled={saving}
            className="rounded-lg bg-[#10B468] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            {saving ? 'Պահպանվում է...' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="promo-banner-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <span className={ADMIN_LABEL_CLASS}>Կատեգորիա *</span>
          <AdminSelect
            value={category}
            onChange={setCategory}
            ariaLabel="Կատեգորիա"
            options={categories.map((c) => ({
              value: c.slug,
              label: c.name,
            }))}
          />
        </div>

        <ImageCropEditor
          label={
            banner?.placement === 'hero_side'
              ? 'Նկար * (2.2:1 կողքի կադր)'
              : 'Նկար * (16:9 կադր)'
          }
          aspectRatio={banner?.placement === 'hero_side' ? 2.2 : 16 / 9}
          outputWidth={banner?.placement === 'hero_side' ? 1320 : 1280}
          outputHeight={banner?.placement === 'hero_side' ? 600 : 720}
          sourceUrl={activeSourceUrl}
          onFileSelected={setImageFile}
          selectedFileName={imageFile?.name}
          onTransformChange={setCropDirty}
          exportRef={cropExportRef}
        />

        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
          <AdminCheckbox
            variant="switch"
            checked={isActive}
            onChange={setIsActive}
            label="Ակտիվ է"
          />
        </div>

        {error && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </form>
    </AdminModal>
  )
}

/* ─────────────────────────── Hero Slide Modal ─────────────────────────── */

export function HeroSlideModal({
  open,
  onClose,
  slide,
  categories,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  slide: AdminHeroSlide | null
  categories: AdminCategory[]
  onSaved: () => void
}) {
  const { showToast } = useToastActions()
  const [category, setCategory] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [isActive, setIsActive] = useState(true)
  const [cropDirty, setCropDirty] = useState(false)
  const cropExportRef = useRef<(() => Promise<File | null>) | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setImageFile(null)
    setPreview(null)
    setCropDirty(false)
    if (slide) {
      setCategory(slide.category || '')
      setImageUrl(slide.image || '')
      setIsActive(Boolean(slide.isActive))
    } else {
      setCategory('')
      setImageUrl('')
      setIsActive(true)
    }
  }, [open, slide])

  useEffect(() => {
    if (!imageFile) {
      setPreview(null)
      return
    }
    const u = URL.createObjectURL(imageFile)
    setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [imageFile])

  const existingImg = slide ? getHeroSlideImageUrl(slide.files, 'large') || slide.image : ''
  const slideSourceUrl = preview || existingImg

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    if (!slideSourceUrl) {
      setError('Ավելացրեք սլայդի նկարը')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const code =
        slide?.id ||
        `slide-${Date.now().toString(36).slice(-4)}${Math.floor(10 + Math.random() * 89)}`

      let fileToUpload: File | null = imageFile
      if ((imageFile || cropDirty) && cropExportRef.current) {
        try {
          const cropped = await cropExportRef.current()
          if (cropped) fileToUpload = cropped
        } catch (cropErr) {
          if (cropDirty && !imageFile) {
            throw cropErr instanceof Error
              ? cropErr
              : new Error('Չհաջողվեց կտրել նկարը․ փորձեք վերբեռնել համակարգչից')
          }
        }
      }

      if (fileToUpload) {
        const fd = new FormData()
        fd.append('code', code)
        fd.append('title', slide?.title || '')
        fd.append('subtitle', slide?.subtitle || '')
        fd.append('badge', slide?.badge || '')
        fd.append('bgColor', slide?.bgColor || '#EAE4DC')
        fd.append('category', category)
        fd.append('image', imageUrl.trim())
        fd.append('isActive', String(isActive))
        fd.append('hero_slide_img', fileToUpload)
        if (slide) await updateHeroSlide(slide.dbId, fd)
        else await createHeroSlide(fd)
      } else {
        const payload = {
          code,
          title: slide?.title || '',
          subtitle: slide?.subtitle || '',
          badge: slide?.badge || '',
          bgColor: slide?.bgColor || '#EAE4DC',
          category,
          image: imageUrl.trim(),
          isActive,
        }
        if (slide) await updateHeroSlide(slide.dbId, payload)
        else await createHeroSlide(payload)
      }
      invalidateStorefrontCaches()
      showToast(slide ? 'Սլայդը թարմացվեց' : 'Նոր սլայդը ավելացվեց')
      onSaved()
      onClose()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Չհաջողվեց պահպանել սլայդը'
      setError(msg)
      showToast(msg, 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={saving}
      title={slide ? 'Խմբագրել գլխավոր սլայդը' : 'Նոր գլխավոր սլայդ'}
      maxWidth="max-w-xl"
      footer={
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] disabled:opacity-50"
          >
            Չեղարկել
          </button>
          <button
            type="submit"
            form="hero-slide-form"
            disabled={saving}
            className="rounded-lg bg-[#10B468] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            {saving ? 'Պահպանվում է...' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="hero-slide-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <span className={ADMIN_LABEL_CLASS}>Կատեգորիա (որտեղ տանի սեղմելիս)</span>
          <AdminSelect
            value={category}
            onChange={setCategory}
            ariaLabel="Կատեգորիա"
            options={[
              { value: '', label: 'Բոլոր ապրանքները (Խանութ)' },
              ...categories.map((c) => ({
                value: c.slug,
                label: c.name,
              })),
            ]}
          />
        </div>

        <ImageCropEditor
          label="Սլայդի նկար * (2.2:1 գլխավոր կադր)"
          aspectRatio={2.2}
          outputWidth={1540}
          outputHeight={700}
          sourceUrl={slideSourceUrl}
          onFileSelected={setImageFile}
          selectedFileName={imageFile?.name}
          onTransformChange={setCropDirty}
          exportRef={cropExportRef}
        />

        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
          <AdminCheckbox
            variant="switch"
            checked={isActive}
            onChange={setIsActive}
            label="Ակտիվ է"
          />
        </div>

        {error && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </form>
    </AdminModal>
  )
}
