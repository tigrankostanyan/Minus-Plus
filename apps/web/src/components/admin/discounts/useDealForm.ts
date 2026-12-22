import { useEffect, useState, type FormEvent } from 'react'
import { useToastActions } from '~/context/ToastContext'
import { getDealImageUrl, getProductImageUrl } from '~/lib/media'
import {
  createDeal,
  getAdminProductsPage,
  updateDeal,
  type AdminDeal,
  type AdminProduct,
} from '~/services/adminApi'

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

export function useDealForm({
  open,
  deal,
  onSaved,
  onClose,
}: {
  open: boolean
  deal: AdminDeal | null
  onSaved: () => void
  onClose: () => void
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

  return {
    isEdit,
    productOptions,
    setProductSearch,
    loadingProducts,
    selectedProductLabel,
    productId,
    name,
    basePrice,
    discountPercent,
    setDiscountPercent,
    endsAtInput,
    setEndsAtInput,
    imageUrl,
    setImageUrl,
    imageFile,
    setImageFile,
    preview,
    isActive,
    setIsActive,
    saving,
    error,
    parsedDiscount,
    validDiscount,
    calculatedOldPrice,
    calculatedPrice,
    existingImg,
    handleSelectProduct,
    handleSubmit,
  }
}
