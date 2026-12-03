import { useEffect, useRef, useState, type FormEvent } from 'react'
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
  ADMIN_TEXTAREA_CLASS,
  AdminCheckbox,
  AdminColorPicker,
  AdminSelect,
} from './AdminFormControls'
import { AdminModal, ImageUploadField } from './AdminUi'

/* ─────────────────────────── Deal Modal ─────────────────────────── */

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
  const [producer, setProducer] = useState('')
  const [price, setPrice] = useState('')
  const [oldPrice, setOldPrice] = useState('')
  const [hours, setHours] = useState('24')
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
      setProducer(deal.producer)
      setPrice(String(deal.price))
      setOldPrice(String(deal.oldPrice))
      setHours(String(deal.endsAtOffsetHours))
      setImageUrl(deal.image || '')
      setIsActive(Boolean(deal.isActive))
    } else {
      setCode(`deal-${Date.now().toString(36).slice(-4)}${Math.floor(10 + Math.random() * 89)}`)
      setProductId('')
      setSelectedProductLabel('')
      setName('')
      setProducer('Plus-Minus')
      setPrice('')
      setOldPrice('')
      setHours('24')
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
            setPrice(String(first.price))
            setOldPrice(
              first.oldPrice ? String(first.oldPrice) : String(Math.round(first.price * 1.15)),
            )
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
  }, [open, productSearch, deal])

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
      if (!isEdit) {
        setName(p.name)
        setProducer(p.producer)
        setPrice(String(p.price))
        setOldPrice(String(p.oldPrice || Math.round(p.price * 1.15)))
        setImageUrl(getProductImageUrl(p.files, 'large') || p.image || '')
      }
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    if (!code.trim() || !productId || !name.trim() || !price || !oldPrice) {
      setError('Լրացրեք բոլոր պարտադիր դաշտերը')
      return
    }
    const parsedPrice = Number(price)
    const parsedOldPrice = Number(oldPrice)
    const parsedHours = Number(hours)
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || !Number.isFinite(parsedOldPrice) || parsedOldPrice < 0) {
      setError('Մուտքագրեք վավեր ոչ բացասական գներ')
      return
    }
    if (!Number.isFinite(parsedHours) || parsedHours < 1) {
      setError('Տևողությունը պետք է լինի առնվազն 1 ժամ')
      return
    }

    setSaving(true)
    setError(null)
    try {
      if (imageFile) {
        const fd = new FormData()
        fd.append('code', code.trim())
        fd.append('productId', productId)
        fd.append('name', name.trim())
        fd.append('producer', producer.trim() || 'Plus-Minus')
        fd.append('price', String(Math.round(Number(price))))
        fd.append('oldPrice', String(Math.round(Number(oldPrice))))
        fd.append('endsAtOffsetHours', String(Number(hours) || 24))
        fd.append('image', imageUrl.trim())
        fd.append('isActive', String(isActive))
        fd.append('deal_img', imageFile)
        if (deal) {
          await updateDeal(deal.dbId, fd)
        } else {
          await createDeal(fd)
        }
      } else {
        const payload = {
          code: code.trim(),
          productId,
          name: name.trim(),
          producer: producer.trim() || 'Plus-Minus',
          price: Math.round(Number(price)),
          oldPrice: Math.round(Number(oldPrice)),
          endsAtOffsetHours: Number(hours) || 24,
          image: imageUrl.trim(),
          isActive,
        }
        if (deal) {
          await updateDeal(deal.dbId, payload)
        } else {
          await createDeal(payload)
        }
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
      maxWidth="max-w-xl"
      footer={
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] disabled:opacity-50"
          >
            Չեղարկել
          </button>
          <button
            type="submit"
            form="deal-form"
            disabled={saving}
            className="rounded-xl bg-[#3BB77E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#249360] disabled:opacity-60"
          >
            {saving ? 'Պահպանվում է...' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="deal-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <span className={ADMIN_LABEL_CLASS}>
              Կապված ապրանք *
            </span>
            <AdminSelect
              searchable
              value={productId}
              selectedLabel={selectedProductLabel}
              onSearchChange={setProductSearch}
              loading={loadingProducts}
              onChange={handleSelectProduct}
              ariaLabel="Կապված ապրանք"
              placeholder="Ընտրեք ապրանքը"
              options={productOptions.map((p) => ({
                value: p.id,
                label: p.name,
                hint: p.id,
              }))}
            />
          </div>
          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Կոդ *
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Վերնագիր *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Արտադրող *
            </label>
            <input
              type="text"
              required
              value={producer}
              onChange={(e) => setProducer(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3.5">
          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Ակցիայի գին (֏) *
            </label>
            <input
              type="number"
              required
              min={0}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Հին գին (֏) *
            </label>
            <input
              type="number"
              required
              min={0}
              value={oldPrice}
              onChange={(e) => setOldPrice(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Տևողություն (ժամ)
            </label>
            <input
              type="number"
              min={1}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
        </div>

        <ImageUploadField
          label="Նկար"
          previewUrl={preview || imageUrl || existingImg}
          imageUrl={imageUrl}
          onImageUrlChange={setImageUrl}
          onFileChange={setImageFile}
          onClearFile={() => setImageFile(null)}
          selectedFileName={imageFile?.name}
        />

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
          <AdminCheckbox
            variant="switch"
            checked={isActive}
            onChange={setIsActive}
            label="Ակտիվ է"
          />
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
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
  const [code, setCode] = useState('')
  const [title, setTitle] = useState('')
  const [ctaLabel, setCtaLabel] = useState('Գնել հիմա')
  const [category, setCategory] = useState('fruits')
  const [bgColor, setBgColor] = useState('#F0ECE3')
  const [imageUrl, setImageUrl] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [isActive, setIsActive] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const categoriesRef = useRef(categories)
  categoriesRef.current = categories

  useEffect(() => {
    if (!open) return
    setError(null)
    setImageFile(null)
    setPreview(null)
    if (banner) {
      setCode(banner.id)
      setTitle(banner.title)
      setCtaLabel(banner.ctaLabel || 'Գնել հիմա')
      setCategory(banner.category || categoriesRef.current[0]?.slug || 'fruits')
      setBgColor(banner.bgColor || '#F0ECE3')
      setImageUrl(banner.image || '')
      setIsActive(Boolean(banner.isActive))
    } else {
      setCode(`promo-${Date.now().toString(36).slice(-4)}${Math.floor(10 + Math.random() * 89)}`)
      setTitle('')
      setCtaLabel('Գնել հիմա')
      setCategory(categoriesRef.current[0]?.slug || 'fruits')
      setBgColor('#F0ECE3')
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    if (!code.trim() || !title.trim() || !category) {
      setError('Լրացրեք պարտադիր դաշտերը')
      return
    }
    setSaving(true)
    setError(null)
    try {
      if (imageFile) {
        const fd = new FormData()
        fd.append('code', code.trim())
        fd.append('title', title.trim())
        fd.append('ctaLabel', ctaLabel.trim() || 'Գնել հիմա')
        fd.append('category', category)
        fd.append('bgColor', bgColor)
        fd.append('image', imageUrl.trim())
        fd.append('isActive', String(isActive))
        fd.append('promo_banner_img', imageFile)
        if (banner) await updatePromoBanner(banner.dbId, fd)
        else await createPromoBanner(fd)
      } else {
        const payload = {
          code: code.trim(),
          title: title.trim(),
          ctaLabel: ctaLabel.trim() || 'Գնել հիմա',
          category,
          bgColor,
          image: imageUrl.trim(),
          isActive,
        }
        if (banner) await updatePromoBanner(banner.dbId, payload)
        else await createPromoBanner(payload)
      }
      showToast(banner ? 'Պրոմո բանները թարմացվեց' : 'Նոր բանները ավելացվեց')
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց պահպանել բանները')
    } finally {
      setSaving(false)
    }
  }

  const existingImg = banner ? getPromoBannerImageUrl(banner.files, 'large') || banner.image : ''

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={saving}
      title={banner ? 'Խմբագրել պրոմո բանները' : 'Նոր պրոմո բաններ'}
      maxWidth="max-w-lg"
      footer={
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] disabled:opacity-50"
          >
            Չեղարկել
          </button>
          <button
            type="submit"
            form="promo-banner-form"
            disabled={saving}
            className="rounded-xl bg-[#3BB77E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#249360] disabled:opacity-60"
          >
            {saving ? 'Պահպանվում է...' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="promo-banner-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className={ADMIN_LABEL_CLASS}>Կոդ *</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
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
        </div>

        <div>
          <label className={ADMIN_LABEL_CLASS}>Վերնագիր *</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={ADMIN_INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className={ADMIN_LABEL_CLASS}>Կոճակի տեքստ</label>
            <input
              type="text"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <span className={ADMIN_LABEL_CLASS}>Ֆոնի գույն</span>
            <AdminColorPicker
              value={bgColor}
              onChange={setBgColor}
              ariaLabel="Ֆոնի գույն"
            />
          </div>
        </div>

        <ImageUploadField
          label="Նկար"
          previewUrl={preview || imageUrl || existingImg}
          imageUrl={imageUrl}
          onImageUrlChange={setImageUrl}
          onFileChange={setImageFile}
          onClearFile={() => setImageFile(null)}
          selectedFileName={imageFile?.name}
        />

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
          <AdminCheckbox
            variant="switch"
            checked={isActive}
            onChange={setIsActive}
            label="Ակտիվ է"
          />
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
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
  onSaved,
}: {
  open: boolean
  onClose: () => void
  slide: AdminHeroSlide | null
  onSaved: () => void
}) {
  const { showToast } = useToastActions()
  const [code, setCode] = useState('')
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [badge, setBadge] = useState('')
  const [bgColor, setBgColor] = useState('#EAE4DC')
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
    if (slide) {
      setCode(slide.id)
      setTitle(slide.title)
      setSubtitle(slide.subtitle)
      setBadge(slide.badge || '')
      setBgColor(slide.bgColor || '#EAE4DC')
      setImageUrl(slide.image || '')
      setIsActive(Boolean(slide.isActive))
    } else {
      setCode(`slide-${Date.now().toString(36).slice(-4)}${Math.floor(10 + Math.random() * 89)}`)
      setTitle('')
      setSubtitle('')
      setBadge('Օրվա հատուկ առաջարկ')
      setBgColor('#EAE4DC')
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    if (!code.trim() || !title.trim() || !subtitle.trim()) {
      setError('Կոդը, վերնագիրը և ենթավերնագիրը պարտադիր են')
      return
    }
    setSaving(true)
    setError(null)
    try {
      if (imageFile) {
        const fd = new FormData()
        fd.append('code', code.trim())
        fd.append('title', title.trim())
        fd.append('subtitle', subtitle.trim())
        fd.append('badge', badge.trim())
        fd.append('bgColor', bgColor)
        fd.append('image', imageUrl.trim())
        fd.append('isActive', String(isActive))
        fd.append('hero_slide_img', imageFile)
        if (slide) await updateHeroSlide(slide.dbId, fd)
        else await createHeroSlide(fd)
      } else {
        const payload = {
          code: code.trim(),
          title: title.trim(),
          subtitle: subtitle.trim(),
          badge: badge.trim(),
          bgColor,
          image: imageUrl.trim(),
          isActive,
        }
        if (slide) await updateHeroSlide(slide.dbId, payload)
        else await createHeroSlide(payload)
      }
      showToast(slide ? 'Սլայդը թարմացվեց' : 'Նոր սլայդը ավելացվեց')
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց պահպանել սլայդը')
    } finally {
      setSaving(false)
    }
  }

  const existingImg = slide ? getHeroSlideImageUrl(slide.files, 'large') || slide.image : ''

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={saving}
      title={slide ? 'Խմբագրել գլխավոր սլայդը' : 'Նոր գլխավոր սլայդ'}
      maxWidth="max-w-lg"
      footer={
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] disabled:opacity-50"
          >
            Չեղարկել
          </button>
          <button
            type="submit"
            form="hero-slide-form"
            disabled={saving}
            className="rounded-xl bg-[#3BB77E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#249360] disabled:opacity-60"
          >
            {saving ? 'Պահպանվում է...' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="hero-slide-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className={ADMIN_LABEL_CLASS}>Կոդ *</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label className={ADMIN_LABEL_CLASS}>Պիտակ (Badge)</label>
            <input
              type="text"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label className={ADMIN_LABEL_CLASS}>Վերնագիր *</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={ADMIN_INPUT_CLASS}
          />
        </div>

        <div>
          <label className={ADMIN_LABEL_CLASS}>Ենթավերնագիր *</label>
          <textarea
            rows={2}
            required
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className={ADMIN_TEXTAREA_CLASS}
          />
        </div>

        <div>
          <span className={ADMIN_LABEL_CLASS}>Ֆոնի գույն</span>
          <AdminColorPicker
            value={bgColor}
            onChange={setBgColor}
            ariaLabel="Ֆոնի գույն"
          />
        </div>

        <ImageUploadField
          label="Սլայդի նկար"
          previewUrl={preview || imageUrl || existingImg}
          imageUrl={imageUrl}
          onImageUrlChange={setImageUrl}
          onFileChange={setImageFile}
          onClearFile={() => setImageFile(null)}
          selectedFileName={imageFile?.name}
        />

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
          <AdminCheckbox
            variant="switch"
            checked={isActive}
            onChange={setIsActive}
            label="Ակտիվ է"
          />
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </form>
    </AdminModal>
  )
}
