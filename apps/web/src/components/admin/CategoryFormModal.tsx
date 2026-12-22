import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useToastActions } from '~/context/ToastContext'
import { getCategoryImageUrl } from '~/lib/media'
import {
  createCategory,
  updateCategory,
  type AdminCategory,
} from '~/services/adminApi'
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  AdminCheckbox,
} from './AdminFormControls'
import { AdminModal } from './AdminUi'
import { ImageCropEditor } from './ImageCropEditor'
import { slugifyArmenian } from './ProductFormModal'

interface CategoryFormModalProps {
  open: boolean
  onClose: () => void
  category: AdminCategory | null
  onSaved: (saved: AdminCategory) => void
}

export function CategoryFormModal({
  open,
  onClose,
  category,
  onSaved,
}: CategoryFormModalProps) {
  const { showToast } = useToastActions()
  const isEdit = Boolean(category)

  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [isActive, setIsActive] = useState(true)
  type SubFormItem = {
    name: string
    slug: string
    subcategories: Array<{ name: string; slug: string }>
  }
  const [subcategories, setSubcategories] = useState<SubFormItem[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [filePreview, setFilePreview] = useState<string | null>(null)
  const [cropDirty, setCropDirty] = useState(false)
  const cropExportRef = useRef<(() => Promise<File | null>) | null>(null)

  const existingImageUrl = category ? getCategoryImageUrl(category.files, 'large') : null
  const activePreviewUrl = filePreview || existingImageUrl

  useEffect(() => {
    if (!imageFile) {
      setFilePreview(null)
      return
    }
    const url = URL.createObjectURL(imageFile)
    setFilePreview(url)
    return () => URL.revokeObjectURL(url)
  }, [imageFile])

  useEffect(() => {
    if (!open) return
    setError(null)
    setImageFile(null)
    setCropDirty(false)
    if (category) {
      setName(category.name)
      setSlug(category.slug)
      setIsActive(Boolean(category.isActive))
      setSubcategories(
        category.subcategories.map((s) => ({
          name: s.name,
          slug: s.slug,
          subcategories: (s.subcategories ?? []).map((c) => ({
            name: c.name,
            slug: c.slug,
          })),
        })),
      )
    } else {
      setName('')
      setSlug('')
      setIsActive(true)
      setSubcategories([{ name: '', slug: '', subcategories: [] }])
    }
  }, [open, category])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return

    const trimmedName = name.trim()
    const trimmedSlug = (isEdit && slug.trim() ? slug.trim() : slugifyArmenian(trimmedName)).trim()
    if (!trimmedName || !trimmedSlug) {
      setError('Կատեգորիայի անվանումը պարտադիր է')
      return
    }
    if (!activePreviewUrl) {
      setError('Կատեգորիայի նկարը պարտադիր է')
      return
    }

    const validSubs = subcategories
      .map((s) => ({
        name: s.name.trim(),
        slug: (s.slug.trim() || slugifyArmenian(s.name)).trim(),
        subcategories: s.subcategories
          .map((c) => ({
            name: c.name.trim(),
            slug: (c.slug.trim() || slugifyArmenian(c.name)).trim(),
          }))
          .filter((c) => c.name && c.slug),
      }))
      .filter((s) => s.name && s.slug)

    setError(null)
    setSaving(true)

    try {
      let uploadFile = imageFile
      if (cropDirty && cropExportRef.current) {
        const cropped = await cropExportRef.current()
        if (cropped) {
          uploadFile = cropped
        }
      }

      const baseFields = {
        name: trimmedName,
        slug: trimmedSlug,
        isActive,
        subcategories: validSubs,
      }
      let payload: FormData | Record<string, unknown>
      if (uploadFile) {
        const fd = new FormData()
        fd.append('name', baseFields.name)
        fd.append('slug', baseFields.slug)
        fd.append('isActive', String(baseFields.isActive))
        fd.append('subcategories', JSON.stringify(baseFields.subcategories))
        fd.append('category_img', uploadFile)
        payload = fd
      } else {
        payload = baseFields
      }
      let saved: AdminCategory
      if (category) {
        saved = await updateCategory(category.dbId, payload)
        showToast('Կատեգորիան թարմացվեց')
      } else {
        saved = await createCategory(payload)
        showToast('Կատեգորիան ստեղծվեց')
      }
      onSaved(saved)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Չհաջողվեց պահպանել կատեգորիան')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Խմբագրել կատեգորիան' : 'Նոր կատեգորիա'}
      subtitle="Կատեգորիայի անվանումը, նկարը և ենթակատեգորիաները"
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
            form="category-form"
            disabled={saving}
            className="rounded-lg bg-[#10B468] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            {saving ? 'Պահպանվում է...' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className={ADMIN_LABEL_CLASS}>
              Անվանում *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (!isEdit) setSlug(slugifyArmenian(e.target.value))
              }}
              placeholder="Կաթնամթերք և ձու"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div className="flex items-end pb-0.5">
            <div className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
              <AdminCheckbox
                variant="switch"
                checked={isActive}
                onChange={setIsActive}
                label="Ակտիվ է"
                className="w-full"
              />
            </div>
          </div>
        </div>

        <ImageCropEditor
          label="Կատեգորիայի նկար * (1:1 քառակուսի կադր)"
          aspectRatio={1}
          outputWidth={800}
          outputHeight={800}
          maxFrameWidthClass="max-w-[280px]"
          sourceUrl={activePreviewUrl || ''}
          onFileSelected={setImageFile}
          selectedFileName={imageFile?.name}
          onTransformChange={setCropDirty}
          exportRef={cropExportRef}
        />

        <div className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#374151]">Ենթակատեգորիաներ</span>
            <button
              type="button"
              onClick={() =>
                setSubcategories((prev) => [
                  ...prev,
                  { name: '', slug: '', subcategories: [] },
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg bg-[#E6FCF1] px-2.5 py-1 text-[11px] font-semibold text-[#0E9F5A] hover:bg-[#E6FCF1]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Ավելացնել</span>
            </button>
          </div>

          {subcategories.length === 0 ? (
            <p className="text-xs text-[#6B7280]">Ենթակատեգորիաներ չկան</p>
          ) : (
            <div className="space-y-2.5">
              {subcategories.map((sub, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={sub.name}
                      onChange={(e) => {
                        const val = e.target.value
                        setSubcategories((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  name: val,
                                  slug: item.slug || slugifyArmenian(val),
                                }
                              : item,
                          ),
                        )
                      }}
                      placeholder="Անվանում (օր․ Պանիր և կարագ)"
                      className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#10B468]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSubcategories((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  subcategories: [
                                    ...item.subcategories,
                                    { name: '', slug: '' },
                                  ],
                                }
                              : item,
                          ),
                        )
                      }
                      title="Ավելացնել ներքին ենթաբաժին"
                      className="rounded-lg bg-[#F1F5F9] px-2 py-1.5 text-[10px] font-semibold text-[#475569] hover:bg-[#E2E8F0]"
                    >
                      + Ներքին
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSubcategories((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Հեռացնել ենթակատեգորիան"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {sub.subcategories.length > 0 && (
                    <div className="ml-5 space-y-1.5 border-l-2 border-[#E2E8F0] pl-3">
                      {sub.subcategories.map((child, cIdx) => (
                        <div key={cIdx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={child.name}
                            onChange={(e) => {
                              const val = e.target.value
                              setSubcategories((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        subcategories: item.subcategories.map((c, ci) =>
                                          ci === cIdx
                                            ? {
                                                name: val,
                                                slug: c.slug || slugifyArmenian(val),
                                              }
                                            : c,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }}
                            placeholder="Ներքին ենթաբաժին"
                            className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] outline-none focus:border-[#10B468]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setSubcategories((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        subcategories: item.subcategories.filter(
                                          (_, ci) => ci !== cIdx,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }
                            className="rounded-lg p-1 text-[#9CA3AF] hover:bg-rose-50 hover:text-rose-600"
                            aria-label="Հեռացնել ներքին ենթաբաժինը"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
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
