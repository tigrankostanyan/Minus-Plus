import { ADMIN_INPUT_CLASS } from '../AdminFormControls'
import type { ProductVariantDraft } from './ProductVariantsSection'

type SellingKey = 'sku' | 'price' | 'oldPrice' | 'unit' | 'description'

interface VariantSellingFieldsProps {
  variant: ProductVariantDraft
  onChange: (patch: Partial<ProductVariantDraft>) => void
}

const INPUT = `${ADMIN_INPUT_CLASS} h-9 py-1.5 text-xs`

// Optional per-variant selling fields. Empty price = inherit product price (only valid when the unit is unchanged).
export function VariantSellingFields({ variant, onChange }: VariantSellingFieldsProps) {
  const field = (key: SellingKey, label: string, props: Record<string, unknown> = {}) => (
    <label className="flex flex-col gap-1 text-[10.5px] font-semibold text-[#64748B]">
      {label}
      <input
        id={`variant-${variant.id}-${key}`}
        name={`variant-${variant.id}-${key}`}
        value={variant[key] ?? ''}
        onChange={(e) => onChange({ [key]: e.target.value })}
        aria-label={`Տարբերակ «${variant.label || '…'}»՝ ${label}`}
        data-field={`variant-${key}`}
        className={INPUT}
        {...props}
      />
    </label>
  )
  return (
    <div className="space-y-2 border-t border-[#F1F5F9] pt-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {field('sku', 'Արտիկուլ (SKU)', { type: 'text', maxLength: 64, placeholder: 'Ավտոմատ՝ պահպանելիս' })}
        {field('price', 'Գին ֏', { type: 'number', min: 1, step: 1, placeholder: 'ժառանգվում է' })}
        {field('oldPrice', 'Հին գին ֏', { type: 'number', min: 1, step: 1 })}
        {field('unit', 'Չափ / միավոր', { type: 'text', maxLength: 100, placeholder: 'օր․՝ 4 կգ' })}
      </div>
      <label className="flex flex-col gap-1 text-[10.5px] font-semibold text-[#64748B]">
        Տարբերակի նկարագրություն
        <textarea
          id={`variant-${variant.id}-description`}
          name={`variant-${variant.id}-description`}
          value={variant.description ?? ''}
          onChange={(e) => onChange({ description: e.target.value })}
          rows={2}
          maxLength={5000}
          data-field="variant-description"
          className={`${ADMIN_INPUT_CLASS} py-1.5 text-xs`}
        />
      </label>
    </div>
  )
}
