import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useToastActions } from '~/context/ToastContext'
import type { AdminCategory, AdminProduct } from '~/services/adminApi'
import { flattenSubcategories } from '~/utils/categoryTree'
import { numberFieldError, stockFieldError } from '~/utils/numberField'
import {
  buildProductFormFields,
  createEmptyProductFormFields,
  type ProductFormFields,
} from './formFields'
import { buildInitialProductSlides, createEmptyMainSlide } from './helpers'
import { validateAndSubmitProduct } from './submitProduct'
import { useProductSlides } from './useProductSlides'

interface UseProductFormStateParams {
  open: boolean
  product: AdminProduct | null
  categories: AdminCategory[]
  defaultCategorySlug?: string
  defaultSubcategorySlug?: string
  onSaved: () => void
  onClose: () => void
}

export function useProductFormState({
  open,
  product,
  categories,
  defaultCategorySlug,
  defaultSubcategorySlug,
  onSaved,
  onClose,
}: UseProductFormStateParams) {
  const { showToast } = useToastActions()
  const isEdit = Boolean(product)

  const [fields, setFields] = useState<ProductFormFields>(createEmptyProductFormFields)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const setField = useCallback(
    <K extends keyof ProductFormFields>(key: K, value: ProductFormFields[K]) => {
      setFields((prev) => ({ ...prev, [key]: value }))
    },
    [],
  )

  const clearImageUrl = useCallback(() => setField('imageUrl', ''), [setField])
  const handleSlideValidationError = useCallback(
    (msg: string) => showToast(msg, 'Սխալ'),
    [showToast],
  )

  const slideState = useProductSlides({
    imageUrl: fields.imageUrl,
    onClearImageUrl: clearImageUrl,
    onValidationError: handleSlideValidationError,
  })
  const { resetSlides } = slideState

  // Keep latest categories without re-triggering form reset while modal is open
  const categoriesRef = useRef(categories)
  categoriesRef.current = categories

  useEffect(() => {
    if (!open) return
    setError(null)
    resetSlides(
      product ? buildInitialProductSlides(product) : [createEmptyMainSlide()],
    )
    setFields(
      buildProductFormFields(
        product,
        categoriesRef.current,
        defaultCategorySlug,
        defaultSubcategorySlug,
      ),
    )
  }, [open, product, defaultCategorySlug, defaultSubcategorySlug, resetSlides])

  const selectedCategory = categories.find((c) => c.slug === fields.categorySlug)
  const subcategories = flattenSubcategories(selectedCategory?.subcategories ?? [])

  const priceError = numberFieldError(fields.price, { min: 0, label: 'Գին' })
  const discountError = numberFieldError(fields.discountPercent, {
    min: 0,
    max: 99,
    label: 'Զեղչ',
  })
  const stockError = stockFieldError(fields.stock)

  const parsedBasePrice = Number(fields.price)
  const parsedDiscount =
    fields.discountPercent.trim() !== '' ? Number(fields.discountPercent) : 0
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
    const cat = categories.find((c) => c.slug === nextCatSlug)
    setFields((prev) => ({
      ...prev,
      categorySlug: nextCatSlug,
      subcategorySlug: cat?.subcategories[0]?.slug || '',
    }))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return

    setError(null)
    setSaving(true)
    try {
      const result = await validateAndSubmitProduct({
        ...fields,
        product,
        isEdit,
        hasSubcategories: subcategories.length > 0,
        deletedFileIds: slideState.deletedFileIds,
        bakeCurrentSlideCrop: slideState.bakeCurrentSlideCrop,
      })

      if (result.status === 'stock_toast') {
        showToast(result.message, 'Սխալ')
        return
      }
      if (result.status === 'validation_error') {
        setError(result.message)
        showToast(result.message, 'Սխալ')
        return
      }

      showToast(
        product ? 'Հաջողությամբ թարմացվեց' : 'Հաջողությամբ ավելացվեց',
        product ? 'Հաջողությամբ թարմացվեց' : 'Հաջողությամբ ավելացվեց',
        product ? 'update' : 'success',
      )
      onSaved()
      onClose()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Չհաջողվեց պահպանել ապրանքը'
      setError(msg)
      showToast(msg, 'Սխալ')
    } finally {
      setSaving(false)
    }
  }

  return {
    isEdit,
    saving,
    error,
    fields,
    setField,
    subcategories,
    priceError,
    discountError,
    stockError,
    parsedDiscount,
    hasValidDiscount,
    calculatedOldPrice,
    calculatedFinalPrice,
    handleCategoryChange,
    slideState,
    handleSubmit,
  }
}
