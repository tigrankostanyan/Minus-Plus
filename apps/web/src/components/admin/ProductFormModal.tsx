import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_TEXTAREA_CLASS,
  AdminCheckbox,
  AdminSelect,
} from './AdminFormControls'
import { AdminModal, ImageUploadField } from './AdminUi'
import { getProductImageUrl } from '~/lib/media'
import {
  createProduct,
  updateProduct,
  type AdminCategory,
  type AdminProduct,
} from '~/services/adminApi'
import type { ProductBadgeType } from '~/types/shop'
import { useToastActions } from '~/context/ToastContext'
import { flattenSubcategories } from '~/utils/categoryTree'

const HY_TO_LAT: Record<string, string> = {
  ա: 'a', բ: 'b', գ: 'g', դ: 'd', ե: 'e', զ: 'z', է: 'e', ը: 'y', թ: 't',
  ժ: 'zh', ի: 'i', լ: 'l', խ: 'kh', ծ: 'ts', կ: 'k', հ: 'h', ձ: 'dz', ղ: 'gh',
  ճ: 'ch', մ: 'm', յ: 'y', ն: 'n', շ: 'sh', ո: 'o', չ: 'ch', պ: 'p', ջ: 'j',
  ռ: 'r', ս: 's', վ: 'v', տ: 't', ր: 'r', ց: 'ts', ւ: 'u', փ: 'p', ք: 'q',
  օ: 'o', ֆ: 'f', և: 'ev',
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
  const [slugTouched, setSlugTouched] = useState(false)
  const [categorySlug, setCategorySlug] = useState('')
  const [subcategorySlug, setSubcategorySlug] = useState('')
  const [price, setPrice] = useState('')
  const [oldPrice, setOldPrice] = useState('')
  const [unit, setUnit] = useState('1 հատ')
  const [producer, setProducer] = useState('Plus-Minus')
  const [stock, setStock] = useState('20')
  const [isActive, setIsActive] = useState(true)

  const [imageUrl, setImageUrl] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [filePreview, setFilePreview] = useState<string | null>(null)

  const [badgeType, setBadgeType] = useState<'' | ProductBadgeType>('')
  const [badgeLabel, setBadgeLabel] = useState('')

  const [description, setDescription] = useState('')
  const [packOptionsText, setPackOptionsText] = useState('')
  const [tagsText, setTagsText] = useState('')

  const [specWeight, setSpecWeight] = useState('')
  const [specOrigin, setSpecOrigin] = useState('Հայաստան')
  const [specShelfLife, setSpecShelfLife] = useState('')
  const [specStorage, setSpecStorage] = useState('')
  const [specCalories, setSpecCalories] = useState('')

  const [isPopular, setIsPopular] = useState(false)
  const [isFeatured, setIsFeatured] = useState(false)
  const [isNew, setIsNew] = useState(false)
  const [isTopSelling, setIsTopSelling] = useState(false)
  const [isTrending, setIsTrending] = useState(false)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const categoriesRef = useRef(categories)
  categoriesRef.current = categories

  useEffect(() => {
    if (!open) return
    setError(null)
    setImageFile(null)
    setFilePreview(null)
    const cats = categoriesRef.current

    if (product) {
      setName(product.name)
      setSku(product.id)
      setSlug(product.slug)
      setSlugTouched(true)
      setCategorySlug(product.category || cats[0]?.slug || '')
      setSubcategorySlug(
        product.subcategory ||
          cats.find((c) => c.slug === product.category)?.subcategories[0]?.slug ||
          '',
      )
      setPrice(String(product.price))
      setOldPrice(product.oldPrice ? String(product.oldPrice) : '')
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
      setSpecWeight(product.specs?.weight || product.unit || '')
      setSpecOrigin(product.specs?.origin || 'Հայաստան')
      setSpecShelfLife(product.specs?.shelfLife || '')
      setSpecStorage(product.specs?.storage || '')
      setSpecCalories(product.specs?.calories || '')
      setIsPopular(Boolean(product.isPopular))
      setIsFeatured(Boolean(product.isFeatured))
      setIsNew(Boolean(product.isNew))
      setIsTopSelling(Boolean(product.isTopSelling))
      setIsTrending(Boolean(product.isTrending))
    } else {
      const initialCat =
        (defaultCategorySlug
          ? cats.find((c) => c.slug === defaultCategorySlug)
          : undefined) ?? cats[0]
      const initialSub =
        (defaultSubcategorySlug
          ? initialCat?.subcategories.find((s) => s.slug === defaultSubcategorySlug)
          : undefined) ?? initialCat?.subcategories[0]
      setName('')
      setSku(`pm-${Date.now().toString(36).slice(-4)}${Math.floor(10 + Math.random() * 89)}`)
      setSlug('')
      setSlugTouched(false)
      setCategorySlug(initialCat?.slug || '')
      setSubcategorySlug(initialSub?.slug || '')
      setPrice('')
      setOldPrice('')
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
      setSpecWeight('500 գ')
      setSpecOrigin('Հայաստան')
      setSpecShelfLife('')
      setSpecStorage('')
      setSpecCalories('')
      setIsPopular(false)
      setIsFeatured(false)
      setIsNew(true)
      setIsTopSelling(false)
      setIsTrending(false)
    }
  }, [open, product, defaultCategorySlug, defaultSubcategorySlug])

  useEffect(() => {
    if (!imageFile) {
      setFilePreview(null)
      return
    }
    const url = URL.createObjectURL(imageFile)
    setFilePreview(url)
    return () => URL.revokeObjectURL(url)
  }, [imageFile])

  const selectedCategory = categories.find((c) => c.slug === categorySlug)
  const subcategories = flattenSubcategories(selectedCategory?.subcategories ?? [])

  const existingMediaUrl = product
    ? getProductImageUrl(product.files, 'large') || product.image || ''
    : ''
  const previewUrl = filePreview || imageUrl || existingMediaUrl

  const handleNameChange = (nextName: string) => {
    setName(nextName)
    if (!isEdit && !slugTouched) {
      setSlug(slugifyArmenian(nextName))
    }
  }

  const handleCategoryChange = (nextCatSlug: string) => {
    setCategorySlug(nextCatSlug)
    const cat = categories.find((c) => c.slug === nextCatSlug)
    setSubcategorySlug(cat?.subcategories[0]?.slug || '')
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return

    const trimmedName = name.trim()
    const trimmedSku = sku.trim()
    const trimmedSlug = (slug.trim() || slugifyArmenian(trimmedName)).trim()
    const numericPrice = Number(price)

    if (!trimmedName || !trimmedSku || !trimmedSlug) {
      setError('Անվանումը, կոդը (SKU) և հասցեն (slug) պարտադիր են')
      return
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError('Մուտքագրեք վավեր գին')
      return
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
      weight: specWeight.trim() || unit.trim(),
      origin: specOrigin.trim() || 'Հայաստան',
      shelfLife: specShelfLife.trim(),
      storage: specStorage.trim(),
      ...(specCalories.trim() ? { calories: specCalories.trim() } : {}),
    }

    setError(null)
    setSaving(true)

    try {
      if (imageFile) {
        const fd = new FormData()
        fd.append('sku', trimmedSku)
        fd.append('slug', trimmedSlug)
        fd.append('name', trimmedName)
        fd.append('category', categorySlug)
        fd.append('subcategory', subcategories.length > 0 ? subcategorySlug : '')
        fd.append('price', String(Math.round(numericPrice)))
        fd.append('oldPrice', oldPrice.trim() ? String(Math.round(Number(oldPrice))) : '')
        fd.append('unit', unit.trim() || '1 հատ')
        fd.append('producer', producer.trim() || 'Plus-Minus')
        fd.append('stock', String(Math.max(0, parseInt(stock, 10) || 0)))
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
        fd.append('product_img', imageFile)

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
          price: Math.round(numericPrice),
          oldPrice: oldPrice.trim() ? Math.round(Number(oldPrice)) : null,
          unit: unit.trim() || '1 հատ',
          producer: producer.trim() || 'Plus-Minus',
          stock: Math.max(0, parseInt(stock, 10) || 0),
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
        }

        if (product) {
          await updateProduct(product.dbId, payload)
        } else {
          await createProduct(payload)
        }
      }

      showToast(
        product ? 'Ապրանքը հաջողությամբ թարմացվեց' : 'Նոր ապրանքը ավելացվեց',
        'Հաջողվեց',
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
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
          >
            Չեղարկել
          </button>
          <button
            type="submit"
            form="product-form"
            disabled={saving}
            className="rounded-xl bg-[#3BB77E] px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#249360] disabled:opacity-60"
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
            <label className={ADMIN_LABEL_CLASS}>
              Ապրանքի կոդ (SKU) *
            </label>
            <input
              type="text"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="pm-301"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div>
            <label className={ADMIN_LABEL_CLASS}>
              URL Slug *
            </label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => {
                setSlugTouched(true)
                setSlug(e.target.value)
              }}
              placeholder="marianna-sour-cream"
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
              placeholder="590"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Հին գին (֏, զեղչի համար)
            </label>
            <input
              type="number"
              min={0}
              value={oldPrice}
              onChange={(e) => setOldPrice(e.target.value)}
              placeholder="680"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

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
              Արտադրող
            </label>
            <input
              type="text"
              value={producer}
              onChange={(e) => setProducer(e.target.value)}
              placeholder="Մարիաննա"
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
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div className="flex items-end pb-1.5">
            <div className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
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

        <ImageUploadField
          label="Ապրանքի նկար"
          previewUrl={previewUrl}
          imageUrl={imageUrl}
          onImageUrlChange={setImageUrl}
          onFileChange={setImageFile}
          onClearFile={() => setImageFile(null)}
          selectedFileName={imageFile?.name}
        />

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
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ապրանքի համառոտ նկարագրությունը..."
            className={ADMIN_TEXTAREA_CLASS}
          />
        </div>

        <div className="rounded-2xl border border-[#EEF2F6] bg-[#F8FAFC]/80 p-4">
          <p className="mb-3 text-xs font-bold text-[#334155]">
            Հատկանիշներ և բաժիններ
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {[
              { label: 'Հայտնի', checked: isPopular, set: setIsPopular },
              { label: 'Առաջարկվող', checked: isFeatured, set: setIsFeatured },
              { label: 'Նորույթ', checked: isNew, set: setIsNew },
              { label: 'Ամենավաճառվող', checked: isTopSelling, set: setIsTopSelling },
              { label: 'Թրենդային', checked: isTrending, set: setIsTrending },
            ].map((flag) => (
              <AdminCheckbox
                key={flag.label}
                checked={flag.checked}
                onChange={flag.set}
                label={flag.label}
                className={`rounded-xl border px-3 py-2 transition-colors ${
                  flag.checked
                    ? 'border-[#BCE3C9] bg-[#F3FBF7]'
                    : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-[#64748B]">
              Քաշը
            </label>
            <input
              type="text"
              value={specWeight}
              onChange={(e) => setSpecWeight(e.target.value)}
              placeholder="400 գ"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-[#64748B]">
              Ծագման երկիր
            </label>
            <input
              type="text"
              value={specOrigin}
              onChange={(e) => setSpecOrigin(e.target.value)}
              placeholder="Հայաստան"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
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
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </form>
    </AdminModal>
  )
}
