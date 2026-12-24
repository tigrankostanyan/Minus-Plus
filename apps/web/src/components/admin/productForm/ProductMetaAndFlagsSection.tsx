import { useEffect, useState } from 'react'
import { SlidersHorizontal, Sparkles } from 'lucide-react'
import type { ProductBadgeType } from '~/types/shop'
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  AdminCheckbox,
  AdminSelect,
} from '../AdminFormControls'
import { AdminRichTextEditor } from '../AdminRichTextEditor'
import { BADGE_OPTIONS } from './helpers'

interface ProductMetaAndFlagsSectionProps {
  badgeType: '' | ProductBadgeType
  onBadgeTypeChange: (value: '' | ProductBadgeType) => void
  badgeLabel: string
  onBadgeLabelChange: (value: string) => void
  packOptionsText: string
  onPackOptionsTextChange: (value: string) => void
  tagsText: string
  onTagsTextChange: (value: string) => void
  description: string
  onDescriptionChange: (value: string) => void
  isPopular: boolean
  onIsPopularChange: (value: boolean) => void
  isFeatured: boolean
  onIsFeaturedChange: (value: boolean) => void
  isTopSelling: boolean
  onIsTopSellingChange: (value: boolean) => void
  isDealOfTheDay: boolean
  onIsDealOfTheDayChange: (value: boolean) => void
  dealEndsAtHours: string
  onDealEndsAtHoursChange: (value: string) => void
  specShelfLife: string
  onSpecShelfLifeChange: (value: string) => void
  specStorage: string
  onSpecStorageChange: (value: string) => void
}

export function ProductMetaAndFlagsSection({
  badgeType,
  onBadgeTypeChange,
  badgeLabel,
  onBadgeLabelChange,
  packOptionsText,
  onPackOptionsTextChange,
  tagsText,
  onTagsTextChange,
  description,
  onDescriptionChange,
  isPopular,
  onIsPopularChange,
  isFeatured,
  onIsFeaturedChange,
  isTopSelling,
  onIsTopSellingChange,
  isDealOfTheDay,
  onIsDealOfTheDayChange,
  dealEndsAtHours,
  onDealEndsAtHoursChange,
  specShelfLife,
  onSpecShelfLifeChange,
  specStorage,
  onSpecStorageChange,
}: ProductMetaAndFlagsSectionProps) {
  const hasAnyManualFlag = Boolean(isPopular || isFeatured || isTopSelling || isDealOfTheDay)
  const [placementMode, setPlacementMode] = useState<'auto' | 'manual'>(() =>
    hasAnyManualFlag ? 'manual' : 'auto',
  )

  useEffect(() => {
    setPlacementMode(hasAnyManualFlag ? 'manual' : 'auto')
  }, [hasAnyManualFlag])

  const handleModeChange = (mode: 'auto' | 'manual') => {
    setPlacementMode(mode)
    if (mode === 'auto') {
      onIsPopularChange(false)
      onIsFeaturedChange(false)
      onIsTopSellingChange(false)
      onIsDealOfTheDayChange(false)
    }
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <span className={ADMIN_LABEL_CLASS}>Պիտակ (Badge)</span>
          <AdminSelect
            value={badgeType}
            ariaLabel="Պիտակ"
            onChange={(val) => {
              const nextType = val as '' | ProductBadgeType
              onBadgeTypeChange(nextType)
              const opt = BADGE_OPTIONS.find((b) => b.value === nextType)
              if (opt) onBadgeLabelChange(opt.defaultText)
            }}
            options={BADGE_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.label,
            }))}
          />
        </div>

        <div>
          <label htmlFor="product-badge-label" className={ADMIN_LABEL_CLASS}>Պիտակի տեքստ</label>
          <input id="product-badge-label" name="badgeLabel" type="text" disabled={!badgeType}
            value={badgeLabel}
            onChange={(e) => onBadgeLabelChange(e.target.value)}
            placeholder="Օր․ -15% կամ Թեժ"
            className={ADMIN_INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="product-pack-options" className={ADMIN_LABEL_CLASS}>Փաթեթավորում</label>
          <input id="product-pack-options" name="packOptions" type="text" value={packOptionsText}
            onChange={(e) => onPackOptionsTextChange(e.target.value)}
            placeholder="Օր․ 1,5 լ կամ 500 գ"
            className={ADMIN_INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="product-tags" className={ADMIN_LABEL_CLASS}>Թեգեր (ստորակետով)</label>
          <input id="product-tags" name="tags" type="text" value={tagsText}
            onChange={(e) => onTagsTextChange(e.target.value)}
            placeholder="հայկական, օրգանական, առանց-շաքարի"
            className={ADMIN_INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <span className={ADMIN_LABEL_CLASS}>Նկարագրություն</span>
        <AdminRichTextEditor
          value={description}
          onChange={onDescriptionChange}
          placeholder="Ապրանքի համառոտ նկարագրությունը…"
        />
      </div>

      <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]/80 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#334155]">
            Գլխավոր էջի բաժիններ (որտեղ ցուցադրվի ապրանքը)
          </p>
          <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-0.5">
            <button
              type="button"
              onClick={() => handleModeChange('auto')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                placementMode === 'auto'
                  ? 'bg-[#10B468] text-white'
                  : 'text-[#64748B] hover:text-[#1A2433]'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              <span>Ավտոմատ</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('manual')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                placementMode === 'manual'
                  ? 'bg-[#10B468] text-white'
                  : 'text-[#64748B] hover:text-[#1A2433]'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>Ձեռքով նշել</span>
            </button>
          </div>
        </div>

        {placementMode === 'auto' ? (
          <div className="rounded-lg border border-[#D1FAE5] bg-[#F3FDF8] px-3.5 py-2.5 text-xs leading-relaxed text-[#166534]">
            Համակարգը ինքն է ավտոմատ տեղաբաշխում ապրանքը՝ ըստ պատվերների («Ամենավաճառվող»,
            «Պահանջված», «Թրենդային»), բարձր զեղչի («Օրվա առաջարկներ») և ավելացման ամսաթվի
            («Նոր ավելացված»)։ Ցանկության դեպքում կարող եք անցնել «Ձեռքով նշել» ռեժիմի։
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {[
                {
                  label: 'Պահանջված ապրանքներ',
                  hint: 'Ձեռքով ամրացնել «Պահանջված» բաժնում',
                  checked: isPopular,
                  set: onIsPopularChange,
                },
                {
                  label: 'Ընտրված / Առաջարկվող',
                  hint: 'Ցուցադրել «Ընտրված» բաժնում',
                  checked: isFeatured,
                  set: onIsFeaturedChange,
                },
                {
                  label: 'Ամենավաճառվող',
                  hint: 'Ձեռքով ամրացնել «Ամենավաճառվող»-ում',
                  checked: isTopSelling,
                  set: onIsTopSellingChange,
                },
                {
                  label: 'Օրվա առաջարկ',
                  hint: 'Ձեռքով ամրացնել «Օրվա առաջարկներ»-ում',
                  checked: isDealOfTheDay,
                  set: onIsDealOfTheDayChange,
                },
              ].map((flag) => (
                <div
                  key={flag.label}
                  className={`rounded-lg border px-3 py-2.5 transition-colors ${
                    flag.checked
                      ? 'border-[#A8EDCC] bg-[#F3FDF8]'
                      : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                  }`}
                >
                  <AdminCheckbox
                    checked={flag.checked}
                    onChange={flag.set}
                    label={flag.label}
                  />
                  <p className="mt-1 pl-6 text-[11px] text-[#64748B]">{flag.hint}</p>
                </div>
              ))}
            </div>
            {isDealOfTheDay && (
              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-[#A8EDCC] bg-white px-3.5 py-2.5">
                <label htmlFor="product-deal-hours" className="text-xs font-bold text-[#334155]">
                  Օրվա առաջարկի տևողությունը (ժամ)՝
                </label>
                <input id="product-deal-hours" name="dealEndsAtHours" type="number" min={1} max={720}
                  value={dealEndsAtHours}
                  onChange={(e) => onDealEndsAtHoursChange(e.target.value)}
                  className="w-24 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#1A2433] outline-none focus:border-[#10B468]"
                />
                <span className="text-[11px] text-[#64748B]">
                  Կարող եք նաև խմբագրել «Զեղչեր և ակցիաներ → Օրվա առաջարկներ» բաժնում
                </span>
              </div>
            )}
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="product-spec-shelf-life" className="mb-1.5 block text-[11px] font-semibold text-[#64748B]">
            Պիտանելիություն
          </label>
          <input id="product-spec-shelf-life" name="specShelfLife" type="text" value={specShelfLife}
            onChange={(e) => onSpecShelfLifeChange(e.target.value)}
            placeholder="10 օր"
            className={ADMIN_INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="product-spec-storage" className="mb-1.5 block text-[11px] font-semibold text-[#64748B]">
            Պահպանում
          </label>
          <input id="product-spec-storage" name="specStorage" type="text" value={specStorage}
            onChange={(e) => onSpecStorageChange(e.target.value)}
            placeholder="+2°C..+6°C"
            className={ADMIN_INPUT_CLASS}
          />
        </div>
      </div>
    </>
  )
}
