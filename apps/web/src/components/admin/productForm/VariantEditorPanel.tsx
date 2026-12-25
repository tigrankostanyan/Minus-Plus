import { useState } from 'react'
import { Check, Copy, Lock, Pipette, Trash2 } from 'lucide-react'
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS } from '../AdminFormControls'
import type { ProductSlideDraft } from './helpers'
import type { ProductVariantDraft } from './ProductVariantsSection'
import { VariantColorPickerModal } from './VariantColorPickerModal'

interface EyeDropperCtor {
  new (): { open: () => Promise<{ sRGBHex: string }> }
}

interface VariantEditorPanelProps {
  variant: ProductVariantDraft
  index: number
  totalVariants: number
  baseName: string
  basePrice: string
  baseCostPrice: string
  baseUnit: string
  slides: ProductSlideDraft[]
  imageUrl: string
  getSlideThumbUrl: (slide: ProductSlideDraft | undefined, imageUrl: string) => string
  onUpdate: (patch: Partial<ProductVariantDraft>) => void
  onApplyToAll: (patch: Partial<ProductVariantDraft>) => void
  onToggleSlide: (slideIdx: number) => void
  onRemove: () => void
}

export function VariantEditorPanel({
  variant,
  index,
  totalVariants,
  baseName,
  basePrice,
  baseCostPrice,
  baseUnit,
  slides,
  imageUrl,
  getSlideThumbUrl,
  onUpdate,
  onApplyToAll,
  onToggleSlide,
  onRemove,
}: VariantEditorPanelProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [appliedNotice, setAppliedNotice] = useState(false)

  const handlePipetteClick = async () => {
    const EyeDropperApi = (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper
    if (typeof EyeDropperApi === 'function') {
      try {
        const result = await new EyeDropperApi().open()
        if (result?.sRGBHex) onUpdate({ color: result.sRGBHex.toUpperCase() })
        return
      } catch {
        return
      }
    }
    setPickerOpen(true)
  }

  const handleApplyAll = () => {
    onApplyToAll({
      price: variant.price ?? '',
      discountPercent: variant.discountPercent ?? '',
      costPrice: variant.costPrice ?? '',
      unit: variant.unit ?? '',
      description: variant.description ?? '',
    })
    setAppliedNotice(true)
    window.setTimeout(() => setAppliedNotice(false), 1800)
  }

  const effectiveBasePrice = Number(variant.price?.trim() ? variant.price : basePrice)
  const discountPct = variant.discountPercent?.trim() ? Number(variant.discountPercent) : 0
  const hasValidDiscount =
    Number.isFinite(effectiveBasePrice) && effectiveBasePrice > 0 &&
    Number.isFinite(discountPct) && discountPct > 0 && discountPct < 100
  const finalPrice = hasValidDiscount
    ? Math.round(effectiveBasePrice * (1 - discountPct / 100))
    : Number.isFinite(effectiveBasePrice) && effectiveBasePrice > 0
      ? Math.round(effectiveBasePrice)
      : 0
  const discountAmount = hasValidDiscount ? Math.round(effectiveBasePrice) - finalPrice : 0
  const rawCost = variant.costPrice?.trim() ? Number(variant.costPrice) : Number(baseCostPrice)
  const hasCost = Number.isFinite(rawCost) && rawCost > 0
  const profit = hasCost && finalPrice > 0 ? finalPrice - Math.round(rawCost) : null
  const belowCost = profit !== null && profit < 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <label
            title="Ընտրել գույնը"
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-[#D1D5DB] shadow-2xs"
            style={{ backgroundColor: variant.color }}
          >
            <input
              id={`variant-${variant.id}-color`}
              type="color"
              value={variant.color}
              onChange={(e) => onUpdate({ color: e.target.value.toUpperCase() })}
              aria-label="Ընտրել գույնը"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          <button
            type="button"
            onClick={() => void handlePipetteClick()}
            title="Պիպետկա — վերցնել գույնը նկարից"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#334155] transition-colors hover:border-[#10B468] hover:bg-[#ECF9F2] hover:text-[#0E9F5A]"
          >
            <Pipette className="h-3.5 w-3.5" />
            <span>Գույն նկարից</span>
          </button>
          <span className="hidden font-mono text-xs font-semibold text-[#64748B] sm:inline">{variant.color}</span>
        </div>

        <div className="flex items-center gap-2">
          {totalVariants > 1 && (
            <button
              type="button"
              onClick={handleApplyAll}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#ECF9F2] px-2.5 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#D8F3E5]"
              title="Կիրառել գինը, զեղչը, ինքնարժեքը, չափը և նկարագրությունը մյուս բոլոր տարբերակների վրա"
            >
              {appliedNotice ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{appliedNotice ? 'Կիրառվեց բոլորի վրա' : 'Կիրառել բոլորի վրա'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-bold text-rose-600 transition-colors hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Ջնջել</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor={`variant-${variant.id}-name`} className={ADMIN_LABEL_CLASS}>
            Ապրանքի անվանում (այս տարբերակի համար) <span className="font-normal text-[#94A3B8]">(ոչ պարտադիր)</span>
          </label>
          <input
            id={`variant-${variant.id}-name`}
            type="text"
            value={variant.name ?? ''}
            onChange={(e) => onUpdate({ name: e.target.value })}
            placeholder={baseName ? `Ժառանգվում է (${baseName})` : 'Ապրանքի անվանումը այս գույնի համար'}
            maxLength={255}
            className={ADMIN_INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={`variant-${variant.id}-label`} className={ADMIN_LABEL_CLASS}>Տարբերակի անվանում / գույն *</label>
          <input id={`variant-${variant.id}-label`} type="text" value={variant.label} onChange={(e) => onUpdate({ label: e.target.value })} placeholder="Օր․՝ Հապալաս, Կիտրոն, Սև" maxLength={80} className={ADMIN_INPUT_CLASS} />
        </div>
        <div>
          <label htmlFor={`variant-${variant.id}-stock`} className={ADMIN_LABEL_CLASS}>Պահեստի մնացորդ (հատ) *</label>
          <input id={`variant-${variant.id}-stock`} type="number" min={0} step={1} value={variant.stock} onChange={(e) => onUpdate({ stock: e.target.value })} placeholder="10" className={ADMIN_INPUT_CLASS} />
        </div>
        <div>
          <label htmlFor={`variant-${variant.id}-price`} className={ADMIN_LABEL_CLASS}>
            Գին (֏) <span className="font-normal text-[#94A3B8]">(դատարկ = {basePrice || 'հիմնական'})</span>
          </label>
          <input id={`variant-${variant.id}-price`} type="number" min={1} step={1} value={variant.price ?? ''} onChange={(e) => onUpdate({ price: e.target.value })} placeholder={basePrice ? `Ժառանգվում է (${basePrice} ֏)` : 'Ժառանգվում է'} className={ADMIN_INPUT_CLASS} />
        </div>
        <div>
          <label htmlFor={`variant-${variant.id}-discount`} className={ADMIN_LABEL_CLASS}>Զեղչ (%)</label>
          <input id={`variant-${variant.id}-discount`} type="number" min={0} max={99} step={1} value={variant.discountPercent ?? ''} onChange={(e) => onUpdate({ discountPercent: e.target.value })} placeholder="0" className={ADMIN_INPUT_CLASS} />
        </div>
        <div>
          <label htmlFor={`variant-${variant.id}-cost`} className={ADMIN_LABEL_CLASS}>
            Ինքնարժեք (֏) <span className="font-normal text-[#94A3B8]">(ոչ պարտադիր)</span>
          </label>
          <input id={`variant-${variant.id}-cost`} type="number" min={1} step={1} value={variant.costPrice ?? ''} onChange={(e) => onUpdate({ costPrice: e.target.value })} placeholder={baseCostPrice ? `Հիմնական (${baseCostPrice} ֏)` : 'Օր․՝ 450'} className={ADMIN_INPUT_CLASS} />
        </div>
        <div>
          <label htmlFor={`variant-${variant.id}-unit`} className={ADMIN_LABEL_CLASS}>Չափ / միավոր</label>
          <input id={`variant-${variant.id}-unit`} type="text" maxLength={100} value={variant.unit ?? ''} onChange={(e) => onUpdate({ unit: e.target.value })} placeholder={baseUnit ? `Ժառանգվում է (${baseUnit})` : 'օր․՝ 500 մլ'} className={ADMIN_INPUT_CLASS} />
        </div>
      </div>

      {(hasValidDiscount || hasCost) && finalPrice > 0 && (
        <div
          role={belowCost ? 'alert' : undefined}
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${
            belowCost ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-[#A8EDCC] bg-[#F3FDF8] text-[#374151]'
          }`}
        >
          <span>
            Վերջնական գին՝ <strong>{finalPrice.toLocaleString('hy-AM')} ֏</strong>
            {discountAmount > 0 && (
              <span className="ml-1.5 text-[#6B7280]">(զեղչ՝ -{discountAmount.toLocaleString('hy-AM')} ֏)</span>
            )}
          </span>
          {profit !== null && (
            <span className={`font-bold ${belowCost ? 'text-rose-700' : 'text-[#0E9F5A]'}`}>
              {belowCost
                ? `Ցածր է ինքնարժեքից (${Math.round(rawCost).toLocaleString('hy-AM')} ֏)`
                : `Մաքուր օգուտ՝ +${profit.toLocaleString('hy-AM')} ֏`}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#64748B]">
          <Lock className="h-3.5 w-3.5" />
          <span>Արտիկուլ (SKU) · ավտոմատ ունիկալ</span>
        </span>
        <span className="font-mono font-bold text-[#1A2433]">
          {variant.sku?.trim() || 'Կգեներացվի պահպանելիս'}
        </span>
      </div>

      {slides.length > 0 && (
        <div>
          <span className={ADMIN_LABEL_CLASS}>Կցված նկարներ այս տարբերակին ({variant.slideIndices.length})</span>
          <div className="flex flex-wrap items-center gap-2">
            {slides.map((s, sIdx) => {
              const thumb = getSlideThumbUrl(s, imageUrl)
              const selected = variant.slideIndices.includes(sIdx)
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => onToggleSlide(sIdx)}
                  className={`relative h-14 w-14 overflow-hidden rounded-lg border-2 transition-all ${
                    selected ? 'border-[#10B468] ring-2 ring-[#10B468]/25' : 'border-[#E5E7EB] opacity-55 hover:opacity-100'
                  }`}
                >
                  {thumb ? (
                    <img src={thumb} alt={`Սլայդ ${sIdx + 1}`} className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center bg-[#F1F5F9] text-xs font-bold text-[#64748B]">{sIdx + 1}</span>
                  )}
                  {selected && (
                    <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#10B468] text-white shadow-xs">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div>
        <label htmlFor={`variant-${variant.id}-description`} className={ADMIN_LABEL_CLASS}>
          Տարբերակի առանձին նկարագրություն / գործառույթ
        </label>
        <textarea
          id={`variant-${variant.id}-description`}
          value={variant.description ?? ''}
          onChange={(e) => onUpdate({ description: e.target.value })}
          rows={3}
          maxLength={5000}
          placeholder={`Գրեք «${variant.label || `Տարբերակ ${index + 1}`}»-ի առանձին գործառույթը կամ նկարագրությունը…`}
          className={`${ADMIN_INPUT_CLASS} py-2.5 text-xs leading-relaxed`}
        />
      </div>

      {pickerOpen && (
        <VariantColorPickerModal
          variantLabel={variant.label}
          currentColor={variant.color}
          slides={slides}
          initialSlideIndex={variant.slideIndex}
          imageUrl={imageUrl}
          getSlideThumbUrl={getSlideThumbUrl}
          onPickColor={(hex) => { onUpdate({ color: hex }); setPickerOpen(false) }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  )
}
