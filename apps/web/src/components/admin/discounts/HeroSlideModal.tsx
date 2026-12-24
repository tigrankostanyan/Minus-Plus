import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useToastActions } from '~/context/ToastContext'
import { getHeroSlideImageUrl } from '~/lib/media'
import {
  createHeroSlide,
  updateHeroSlide,
  type AdminCategory,
  type AdminHeroSlide,
} from '~/services/adminApi'
import { invalidateStorefrontCaches } from '~/services/productService'
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS, AdminCheckbox, AdminSelect } from '../AdminFormControls'
import { AdminModal } from '../AdminUi'
import { ImageCropEditor } from '../ImageCropEditor'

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

  useEffect(() => {
    if (!open) return
    setError(null)
    setImageFile(null)
    setPreview(null)
    setCropDirty(false)
    if (slide) {
      setTitle(slide.title || '')
      setCategory(slide.category || '')
      setImageUrl(slide.image || '')
      setIsActive(Boolean(slide.isActive))
    } else {
      setTitle('')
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

      const matchedCategory = categories.find((c) => c.slug === category)
      const resolvedTitle = title.trim() || matchedCategory?.name?.trim() || ''

      if (fileToUpload) {
        const fd = new FormData()
        fd.append('code', code)
        fd.append('title', resolvedTitle)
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
          title: resolvedTitle,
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
            {saving ? 'Պահպանվում է…' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="hero-slide-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="hero-slide-title" className={ADMIN_LABEL_CLASS}>
            Վերնագիր (հասանելիության անուն)
          </label>
          <input
            id="hero-slide-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Եթե դատարկ է, կօգտագործվի բաժնի անվանումը"
            className={ADMIN_INPUT_CLASS}
          />
        </div>

        <div>
          <span className={ADMIN_LABEL_CLASS}>Կատեգորիա (որտեղ տանի սեղմելիս)</span>
          <AdminSelect
            value={category}
            onChange={setCategory}
            ariaLabel="Կատեգորիա"
            options={[
              { value: '', label: 'Ընտրված չէ (սլայդը թաքնված կմնա)' },
              ...categories.map((c) => ({
                value: c.slug,
                label: c.name,
              })),
            ]}
          />
          {(!category ||
            (category !== 'deals' &&
              (categories.find((c) => c.slug === category)?.itemCount ?? 0) === 0)) && (
            <p className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800">
              {!category
                ? 'Սլայդը գլխավոր էջում կցուցադրվի միայն այն դեպքում, երբ կապված է հրապարակված ապրանքներ ունեցող բաժնի հետ։'
                : 'Այս բաժնում այս պահին ապրանքներ չկան։ Սլայդը գլխավոր էջում չի ցուցադրվի, մինչև բաժնում ապրանքներ ավելացվեն։'}
            </p>
          )}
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
