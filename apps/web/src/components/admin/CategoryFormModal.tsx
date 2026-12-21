import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { CategoryIcon } from '~/components/common/CategoryIcon'
import { useToastActions } from '~/context/ToastContext'
import {
  createCategory,
  updateCategory,
  type AdminCategory,
} from '~/services/adminApi'
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  AdminCheckbox,
  AdminColorPicker,
} from './AdminFormControls'
import { AdminModal } from './AdminUi'
import { slugifyArmenian } from './ProductFormModal'

const ICON_OPTIONS = [
  { name: 'Milk', label: 'Կաթնամթերք' },
  { name: 'Apple', label: 'Միրգ և բանջ.' },
  { name: 'Beef', label: 'Մսամթերք' },
  { name: 'Croissant', label: 'Հացաբուլկ.' },
  { name: 'Coffee', label: 'Ըմպելիք' },
  { name: 'Cookie', label: 'Քաղցրավենիք' },
  { name: 'Wine', label: 'Ալկոհոլ' },
  { name: 'Wheat', label: 'Նպարեղեն' },
  { name: 'Leaf', label: 'Օրգանական' },
  { name: 'Fish', label: 'Ձկնեղեն' },
  { name: 'Package', label: 'Փաթեթ' },
  { name: 'ShoppingBasket', label: 'Զամբյուղ' },
]

const BG_PRESETS = [
  { label: 'Կանաչ', value: 'bg-emerald-50', accent: '#3BB77E' },
  { label: 'Երկնագույն', value: 'bg-sky-50', accent: '#0EA5E9' },
  { label: 'Դեղին', value: 'bg-amber-50', accent: '#F59E0B' },
  { label: 'Վարդագույն', value: 'bg-rose-50', accent: '#F43F5E' },
  { label: 'Նարնջագույն', value: 'bg-orange-50', accent: '#EA580C' },
  { label: 'Մանուշակագույն', value: 'bg-purple-50', accent: '#9333EA' },
  { label: 'Փիրուզագույն', value: 'bg-teal-50', accent: '#14B8A6' },
  { label: 'Լայմ', value: 'bg-lime-50', accent: '#65A30D' },
]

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
  const [shortName, setShortName] = useState('')
  const [slug, setSlug] = useState('')
  const [iconName, setIconName] = useState('Milk')
  const [bgClass, setBgClass] = useState('bg-emerald-50')
  const [accentColor, setAccentColor] = useState('#3BB77E')
  const [isActive, setIsActive] = useState(true)
  type SubFormItem = {
    name: string
    slug: string
    subcategories: Array<{ name: string; slug: string }>
  }
  const [subcategories, setSubcategories] = useState<SubFormItem[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (category) {
      setName(category.name)
      setShortName(category.shortName)
      setSlug(category.slug)
      setIconName(category.iconName || 'Milk')
      setBgClass(category.bgClass || 'bg-emerald-50')
      setAccentColor(category.accentColor || '#3BB77E')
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
      setShortName('')
      setSlug('')
      setIconName('Milk')
      setBgClass('bg-emerald-50')
      setAccentColor('#3BB77E')
      setIsActive(true)
      setSubcategories([{ name: '', slug: '', subcategories: [] }])
    }
  }, [open, category])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return

    const trimmedName = name.trim()
    const trimmedSlug = (slug.trim() || slugifyArmenian(trimmedName)).trim()
    if (!trimmedName || !trimmedSlug) {
      setError('Կատեգորիայի անվանումը և slug-ը պարտադիր են')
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
      const payload = {
        name: trimmedName,
        shortName: shortName.trim() || trimmedName,
        slug: trimmedSlug,
        iconName,
        bgClass,
        accentColor,
        isActive,
        subcategories: validSubs,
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
      subtitle="Կատեգորիայի անվանումը, պատկերակը և ենթակատեգորիաները"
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
            form="category-form"
            disabled={saving}
            className="rounded-xl bg-[#3BB77E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#249360] disabled:opacity-60"
          >
            {saving ? 'Պահպանվում է...' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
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

          <div>
            <label className={ADMIN_LABEL_CLASS}>
              Կարճ անվանում
            </label>
            <input
              type="text"
              value={shortName}
              onChange={(e) => setShortName(e.target.value)}
              placeholder="Կաթնամթերք"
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
              onChange={(e) => setSlug(e.target.value)}
              placeholder="dairy"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div className="flex items-end pb-0.5">
            <div className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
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

        <div>
          <span className="mb-2 block text-xs font-semibold text-[#374151]">
            Պատկերակ
          </span>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {ICON_OPTIONS.map((opt) => {
              const selected = iconName === opt.name
              return (
                <button
                  key={opt.name}
                  type="button"
                  onClick={() => setIconName(opt.name)}
                  title={opt.label}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 transition-colors ${
                    selected
                      ? 'border-[#3BB77E] bg-[#F3FBF7] ring-1 ring-[#3BB77E]/25'
                      : 'border-[#E5E7EB] bg-white hover:border-[#BCE3C9] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <CategoryIcon iconName={opt.name} color={accentColor} className="h-7 w-7" />
                  <span className="truncate text-[10px] font-semibold text-[#4B5862]">
                    {opt.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#374151]">
              Ֆոնի գույն
            </span>
            <div className="flex flex-wrap gap-1.5">
              {BG_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => {
                    setBgClass(preset.value)
                    setAccentColor(preset.accent)
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    bgClass === preset.value
                      ? 'border-[#3BB77E] bg-[#ECFDF5] text-[#249360]'
                      : 'border-[#E5E7EB] bg-white text-[#4B5563]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className={ADMIN_LABEL_CLASS}>
              Ակցենտի գույն
            </span>
            <AdminColorPicker
              value={accentColor}
              onChange={setAccentColor}
              ariaLabel="Ակցենտի գույն"
            />
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-[#EFEFF2] bg-[#FAFAFB] p-3.5">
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
              className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#249360] hover:bg-[#DEF9EC]"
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
                                  slug: isEdit ? item.slug : slugifyArmenian(val),
                                }
                              : item,
                          ),
                        )
                      }}
                      placeholder="Անվանում (օր․ Պանիր և կարագ)"
                      className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#3BB77E]"
                    />
                    <input
                      type="text"
                      value={sub.slug}
                      onChange={(e) => {
                        const val = e.target.value
                        setSubcategories((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, slug: val } : item)),
                        )
                      }}
                      placeholder="slug"
                      className="w-28 rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#3BB77E] sm:w-36"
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
                                                slug: isEdit ? c.slug : slugifyArmenian(val),
                                              }
                                            : c,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }}
                            placeholder="Ներքին ենթաբաժին"
                            className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] outline-none focus:border-[#3BB77E]"
                          />
                          <input
                            type="text"
                            value={child.slug}
                            onChange={(e) => {
                              const val = e.target.value
                              setSubcategories((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        subcategories: item.subcategories.map((c, ci) =>
                                          ci === cIdx ? { ...c, slug: val } : c,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }}
                            placeholder="slug"
                            className="w-24 rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] outline-none focus:border-[#3BB77E] sm:w-32"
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
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
      </form>
    </AdminModal>
  )
}
