import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useToastActions } from '~/context/ToastContext'
import { getCategoryImageUrl, getSubcategoryImageUrl } from '~/lib/media'
import {
  createCategory,
  updateCategory,
  type AdminCategory,
} from '~/services/adminApi'
import { slugifyArmenian } from '../ProductFormModal'
import type { SubFormItem } from './SubcategoriesSection'

export function useCategoryForm({
  open,
  category,
  onSaved,
  onClose,
}: {
  open: boolean
  category: AdminCategory | null
  onSaved: (saved: AdminCategory) => void
  onClose: () => void
}) {
  const { showToast } = useToastActions()
  const isEdit = Boolean(category)

  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [isActive, setIsActive] = useState(true)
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
          existingImageUrl:
            getSubcategoryImageUrl(s.files, 'small') ||
            getSubcategoryImageUrl(s.files, 'large'),
          imageFile: null,
          clearImage: false,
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
      setSubcategories([
        { name: '', slug: '', existingImageUrl: null, imageFile: null, clearImage: false, subcategories: [] },
      ])
    }
  }, [open, category])

  const handleNameChange = (value: string) => {
    setName(value)
    if (!isEdit) setSlug(slugifyArmenian(value))
  }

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

    const normalizedSubs = subcategories
      .map((s) => {
        const subName = s.name.trim()
        const subSlug = (s.slug.trim() || slugifyArmenian(s.name)).trim()
        return {
          name: subName,
          slug: subSlug,
          clearImage: Boolean(s.clearImage && !s.imageFile),
          imageFile: s.imageFile ?? null,
          subcategories: s.subcategories
            .map((c) => ({
              name: c.name.trim(),
              slug: (c.slug.trim() || slugifyArmenian(c.name)).trim(),
            }))
            .filter((c) => c.name && c.slug),
        }
      })
      .filter((s) => s.name && s.slug)

    const validSubs = normalizedSubs.map(({ imageFile: _img, ...rest }) => rest)
    const subFiles = normalizedSubs.filter((s) => Boolean(s.imageFile))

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
      if (uploadFile || subFiles.length > 0) {
        const fd = new FormData()
        fd.append('name', baseFields.name)
        fd.append('slug', baseFields.slug)
        fd.append('isActive', String(baseFields.isActive))
        fd.append('subcategories', JSON.stringify(baseFields.subcategories))
        if (uploadFile) {
          fd.append('category_img', uploadFile)
        }
        for (const sf of subFiles) {
          if (sf.imageFile) {
            fd.append(`subcategory_img_${sf.slug}`, sf.imageFile)
          }
        }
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

  return {
    isEdit,
    name,
    handleNameChange,
    isActive,
    setIsActive,
    subcategories,
    setSubcategories,
    saving,
    error,
    imageFile,
    setImageFile,
    activePreviewUrl,
    setCropDirty,
    cropExportRef,
    handleSubmit,
  }
}
