import type { AdminCategory } from '~/services/adminApi'
import type { Subcategory } from '~/types/shop'
import { STOCK_INTEGER_MESSAGE } from '~/utils/numberField'
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  AdminCheckbox,
  AdminSelect,
} from '../AdminFormControls'
import { addHoursAsLocalInput } from './helpers'

type FlattenedSubcategory = Subcategory & { parentSubcategory?: Subcategory }

interface ProductBasicAndPricingFieldsProps {
  name: string
  onNameChange: (value: string) => void
  categories: AdminCategory[]
  categorySlug: string
  onCategoryChange: (value: string) => void
  subcategories: FlattenedSubcategory[]
  subcategorySlug: string
  onSubcategoryChange: (value: string) => void
  price: string
  onPriceChange: (value: string) => void
  priceError: string | null
  costPrice: string
  onCostPriceChange: (value: string) => void
  discountPercent: string
  onDiscountPercentChange: (value: string) => void
  discountError: string | null
  discountEndsAt: string
  onDiscountEndsAtChange: (value: string) => void
  parsedDiscount: number
  hasValidDiscount: boolean
  calculatedOldPrice: number | null
  calculatedFinalPrice: number
  unit: string
  onUnitChange: (value: string) => void
  stock: string
  onStockChange: (value: string) => void
  stockError: string | null
  hasVariants?: boolean
  isActive: boolean
  onIsActiveChange: (value: boolean) => void
}

export function ProductBasicAndPricingFields({
  name,
  onNameChange,
  categories,
  categorySlug,
  onCategoryChange,
  subcategories,
  subcategorySlug,
  onSubcategoryChange,
  price,
  onPriceChange,
  priceError,
  costPrice,
  onCostPriceChange,
  discountPercent,
  onDiscountPercentChange,
  discountError,
  discountEndsAt,
  onDiscountEndsAtChange,
  parsedDiscount,
  hasValidDiscount,
  calculatedOldPrice,
  calculatedFinalPrice,
  unit,
  onUnitChange,
  stock,
  onStockChange,
  stockError,
  hasVariants = false,
  isActive,
  onIsActiveChange,
}: ProductBasicAndPricingFieldsProps) {
  const parsedCost = costPrice.trim() !== '' ? Number(costPrice) : NaN
  const hasValidCost = Number.isFinite(parsedCost) && parsedCost > 0
  const profit = hasValidCost && calculatedFinalPrice > 0 ? calculatedFinalPrice - Math.round(parsedCost) : null
  const isBelowCost = profit !== null && profit < 0

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="product-name" className={ADMIN_LABEL_CLASS}>Ապրանքի անվանում *</label>
        <input
          id="product-name"
          name="name"
          type="text"
          required
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Օր․ «Մարիաննա» թթվասեր 20%"
          className={ADMIN_INPUT_CLASS}
        />
      </div>

      <div>
        <span className={ADMIN_LABEL_CLASS}>Կատեգորիա *</span>
        <AdminSelect
          value={categorySlug}
          onChange={onCategoryChange}
          ariaLabel="Կատեգորիա"
          placeholder="Ընտրեք կատեգորիան"
          options={categories.map((cat) => ({
            value: cat.slug,
            label: cat.name,
          }))}
        />
      </div>

      <div>
        <span className={ADMIN_LABEL_CLASS}>
          Ենթակատեգորիա{subcategories.length > 0 ? ' *' : ''}
        </span>
        <AdminSelect
          value={subcategories.length > 0 ? subcategorySlug : ''}
          onChange={onSubcategoryChange}
          ariaLabel="Ենթակատեգորիա"
          placeholder={
            subcategories.length === 0
              ? 'Ենթակատեգորիաներ չկան'
              : 'Ընտրեք ենթակատեգորիան'
          }
          disabled={subcategories.length === 0}
          options={subcategories.map((sub) => ({
            value: sub.slug,
            label: sub.parentSubcategory
              ? `${sub.parentSubcategory.name} › ${sub.name}`
              : sub.name,
          }))}
        />
      </div>

      <div className="sm:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="product-price" className={ADMIN_LABEL_CLASS}>Գին (֏) *</label>
          <input id="product-price" name="price" type="number" min={0} required value={price} onChange={(e) => onPriceChange(e.target.value)} placeholder="680" aria-invalid={Boolean(priceError)} className={ADMIN_INPUT_CLASS} />
          {priceError && <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">{priceError}</p>}
        </div>
        <div>
          <label htmlFor="product-discount" className={ADMIN_LABEL_CLASS}>Զեղչ (%)</label>
          <input id="product-discount" name="discountPercent" type="number" min={0} max={99} value={discountPercent} onChange={(e) => onDiscountPercentChange(e.target.value)} placeholder="0" aria-invalid={Boolean(discountError)} className={ADMIN_INPUT_CLASS} />
          {discountError && <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">{discountError}</p>}
        </div>
        <div>
          <label htmlFor="product-cost-price" className={ADMIN_LABEL_CLASS}>Ինքնարժեք (֏)</label>
          <input id="product-cost-price" name="costPrice" type="number" min={1} value={costPrice} onChange={(e) => onCostPriceChange(e.target.value)} placeholder="ոչ պարտադիր" className={ADMIN_INPUT_CLASS} />
        </div>
      </div>

      {(hasValidDiscount || hasValidCost) && calculatedFinalPrice > 0 && (
        <div
          role={isBelowCost ? 'alert' : undefined}
          className={`sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${
            isBelowCost
              ? 'border-rose-300 bg-rose-50 text-rose-700'
              : 'border-[#A8EDCC] bg-[#F3FDF8] text-[#374151]'
          }`}
        >
          <span>
            {hasValidDiscount && calculatedOldPrice !== null ? (
              <>
                Զեղչված գին՝ <strong className="text-[#0E9F5A]">{calculatedFinalPrice.toLocaleString('hy-AM')} ֏</strong>{' '}
                <span className="text-[#6B7280] line-through">{calculatedOldPrice.toLocaleString('hy-AM')} ֏</span>{' '}
                <span className="font-semibold text-[#0E9F5A]">(-{Math.round(parsedDiscount)}%)</span>
              </>
            ) : (
              <>Վերջնական գին՝ <strong>{calculatedFinalPrice.toLocaleString('hy-AM')} ֏</strong></>
            )}
          </span>
          {profit !== null && (
            <span className={`font-bold ${isBelowCost ? 'text-rose-700' : 'text-[#0E9F5A]'}`}>
              {isBelowCost
                ? `Ցածր է ինքնարժեքից (${Math.round(parsedCost).toLocaleString('hy-AM')} ֏)`
                : `Մաքուր օգուտ՝ +${profit.toLocaleString('hy-AM')} ֏`}
            </span>
          )}
        </div>
      )}

      {hasValidDiscount && calculatedOldPrice !== null && (
        <div className="sm:col-span-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="product-discount-ends" className="text-xs font-bold text-[#374151]">
                Զեղչի գործողության ժամկետ (մինչև)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: '24 ժամ', hours: 24 },
                  { label: '3 օր', hours: 72 },
                  { label: '7 օր', hours: 168 },
                ].map((preset) => (
                  <button
                    key={preset.hours}
                    type="button"
                    onClick={() =>
                      onDiscountEndsAtChange(addHoursAsLocalInput(preset.hours))
                    }
                    className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#374151] transition-colors hover:border-[#10B468] hover:text-[#0E9F5A]"
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onDiscountEndsAtChange('')}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    !discountEndsAt
                      ? 'border-[#10B468] bg-[#F3FDF8] text-[#0E9F5A]'
                      : 'border-[#D1D5DB] bg-white text-[#6B7280] hover:text-[#1A2433]'
                  }`}
                >
                  Անժամկետ
                </button>
              </div>
            </div>
            <input
              id="product-discount-ends"
              name="discountEndsAt"
              type="datetime-local"
              value={discountEndsAt}
              onChange={(e) => onDiscountEndsAtChange(e.target.value)}
              className={`${ADMIN_INPUT_CLASS} mt-2 bg-white`}
            />
            <p className="mt-1.5 text-[11px] text-[#6B7280]">
              {discountEndsAt
                ? 'Ժամկետը լրանալուց հետո զեղչը ավտոմատ կանջատվի, և կգործի հիմնական գինը։'
                : 'Դատարկ թողնելու դեպքում զեղչը կգործի անժամկետ։'}
            </p>
          </div>
      )}

      <div>
        <label htmlFor="product-unit" className={ADMIN_LABEL_CLASS}>Միավոր / Քաշ</label>
        <input
          id="product-unit"
          name="unit"
          type="text"
          value={unit}
          onChange={(e) => onUnitChange(e.target.value)}
          placeholder="400 գ"
          className={ADMIN_INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor="product-stock" className={ADMIN_LABEL_CLASS}>Պահեստի մնացորդ (հատ)</label>
        <input
          id="product-stock"
          name="stock"
          type="number"
          min={0}
          step={1}
          value={stock}
          disabled={hasVariants}
          readOnly={hasVariants}
          onChange={(e) => {
            e.currentTarget.setCustomValidity('')
            onStockChange(e.target.value)
          }}
          onInvalid={(e) => e.currentTarget.setCustomValidity(STOCK_INTEGER_MESSAGE)}
          aria-invalid={Boolean(stockError)}
          className={
            hasVariants
              ? `${ADMIN_INPUT_CLASS} cursor-not-allowed bg-[#F3F4F6] text-[#6B7280]`
              : ADMIN_INPUT_CLASS
          }
        />
        {hasVariants ? (
          <p className="mt-1 text-[11px] font-medium text-[#6B7280]">
            Հաշվարկվում է ավտոմատ՝ տարբերակների մնացորդների գումարից
          </p>
        ) : (
          stockError && (
            <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
              {stockError}
            </p>
          )
        )}
      </div>

      <div className="sm:col-span-2">
        <div className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
          <AdminCheckbox
            variant="switch"
            checked={isActive}
            onChange={onIsActiveChange}
            label="Ակտիվ է (ցուցադրվում է կայքում)"
            className="w-full"
          />
        </div>
      </div>
    </div>
  )
}
