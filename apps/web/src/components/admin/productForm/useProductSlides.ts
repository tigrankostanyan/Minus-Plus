import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { validateImageFile } from '~/utils/imageFile'
import { createEmptyMainSlide, type ProductSlideDraft } from './helpers'

interface UseProductSlidesOptions {
  imageUrl: string
  onClearImageUrl: () => void
  onValidationError: (message: string) => void
}

export function useProductSlides({
  imageUrl,
  onClearImageUrl,
  onValidationError,
}: UseProductSlidesOptions) {
  const [slides, setSlides] = useState<ProductSlideDraft[]>([createEmptyMainSlide()])
  const [activeSlideKey, setActiveSlideKey] = useState('main')
  const [deletedFileIds, setDeletedFileIds] = useState<number[]>([])
  const [cropDirty, setCropDirty] = useState(false)
  const cropExportRef = useRef<(() => Promise<File | null>) | null>(null)
  const addSlideInputRef = useRef<HTMLInputElement>(null)
  const objectUrlsRef = useRef<string[]>([])

  const revokeObjectUrls = useCallback(() => {
    for (const u of objectUrlsRef.current) {
      URL.revokeObjectURL(u)
    }
    objectUrlsRef.current = []
  }, [])

  useEffect(() => revokeObjectUrls, [revokeObjectUrls])

  const resetSlides = useCallback(
    (nextSlides: ProductSlideDraft[]) => {
      revokeObjectUrls()
      setCropDirty(false)
      setDeletedFileIds([])
      setSlides(nextSlides)
      setActiveSlideKey('main')
    },
    [revokeObjectUrls],
  )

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
        ? {
            ...s,
            originalFile: s.originalFile !== undefined ? s.originalFile : s.newFile,
            originalPreviewUrl:
              s.originalPreviewUrl !== undefined ? s.originalPreviewUrl : s.previewUrl,
            newFile: cropped,
            previewUrl,
            dirty: false,
          }
        : s,
    )
    setSlides(updated)
    setCropDirty(false)
    return updated
  }

  const handleRestoreActiveOriginal = () => {
    if (!activeSlide) return
    setSlides((prev) =>
      prev.map((s) =>
        s.key === activeSlide.key
          ? {
              ...s,
              newFile: s.originalFile !== undefined ? s.originalFile : null,
              previewUrl: s.originalPreviewUrl !== undefined ? s.originalPreviewUrl : null,
              originalFile: undefined,
              originalPreviewUrl: undefined,
              dirty: false,
            }
          : s,
      ),
    )
    setCropDirty(false)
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
          ? {
              ...s,
              newFile: file,
              previewUrl,
              originalFile: file,
              originalPreviewUrl: previewUrl,
              dirty: false,
            }
          : s,
      ),
    )
    setCropDirty(false)
  }

  const handleAddGallerySlides = (
    e: ChangeEvent<HTMLInputElement>,
    onAddedIndices?: (indices: number[]) => void,
  ) => {
    let files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return
    const rejected = files.map(validateImageFile).find(Boolean)
    if (rejected) onValidationError(rejected)
    files = files.filter((f) => !validateImageFile(f))
    if (files.length === 0) return
    const startIdx = slides.length
    const newDrafts: ProductSlideDraft[] = files.map((file, idx) => {
      const previewUrl = URL.createObjectURL(file)
      objectUrlsRef.current.push(previewUrl)
      return {
        key: `new-${Date.now()}-${idx}`,
        role: 'gallery',
        existingUrl: '',
        newFile: file,
        previewUrl,
        originalFile: file,
        originalPreviewUrl: previewUrl,
        dirty: false,
      }
    })
    setSlides((prev) => [...prev, ...newDrafts])
    setActiveSlideKey(newDrafts[0].key)
    setCropDirty(false)
    if (onAddedIndices) {
      onAddedIndices(newDrafts.map((_, i) => startIdx + i))
    }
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
      onClearImageUrl()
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

  return {
    slides,
    activeSlide,
    activeSourceUrl,
    deletedFileIds,
    cropExportRef,
    addSlideInputRef,
    setCropDirty,
    resetSlides,
    bakeCurrentSlideCrop,
    handleSelectSlide,
    handleActiveFileSelected,
    handleAddGallerySlides,
    handleRemoveSlide,
    handleRestoreActiveOriginal,
  }
}
