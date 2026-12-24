import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useToastActions } from '~/context/ToastContext'
import { getPromoBannerImageUrl } from '~/lib/media'
import {
  createPromoBanner,
  updatePromoBanner,
  type AdminCategory,
  type AdminPromoBanner,
} from '~/services/adminApi'
import { invalidateStorefrontCaches } from '~/services/productService'
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS, AdminCheckbox, AdminSelect } from '../AdminFormControls'
import { AdminModal } from '../AdminUi'
import { ImageCropEditor } from '../ImageCropEditor'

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
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('')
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
      setTitle(banner.title || '')
      setCategory(banner.category || categoriesRef.current[0]?.slug || '')
      setImageUrl(banner.image || '')
      setIsActive(Boolean(banner.isActive))
    } else {
      setTitle('')
      setCategory(categoriesRef.current[0]?.slug || '')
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

      const matchedCategory = categories.find((c) => c.slug === category)
      const resolvedTitle = title.trim() || matchedCategory?.name?.trim() || ''

      if (fileToUpload) {
        const fd = new FormData()
        fd.append('code', code)
        fd.append('title', resolvedTitle)
        fd.append('ctaLabel', '')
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
          title: resolvedTitle,
          ctaLabel: '',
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
            {saving ? 'Պահպանվում է…' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="promo-banner-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="promo-banner-title" className={ADMIN_LABEL_CLASS}>
            Վերնագիր (հասանելիության անուն)
          </label>
          <input
            id="promo-banner-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Եթե դատարկ է, կօգտագործվի բաժնի անվանումը"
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
          {category &&
            category !== 'deals' &&
            (categories.find((c) => c.slug === category)?.itemCount ?? 0) === 0 && (
              <p className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800">
                Այս բաժնում այս պահին ապրանքներ չկան։ Բանները գլխավոր էջում չի ցուցադրվի, մինչև բաժնում ապրանքներ ավելացվեն։
              </p>
            )}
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
