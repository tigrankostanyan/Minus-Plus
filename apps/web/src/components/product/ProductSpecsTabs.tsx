import { useState } from 'react'
import { useStoreConfig } from '~/context/StoreConfigContext'
import type { Product } from '~/types/shop'
import {
  getDeliveryFeePerKm,
  getFreeDeliveryMaxKm,
  getMaxDeliveryDistanceKm,
} from '~/utils/deliveryDistance'
import { formatDescriptionForPack, formatDram, freeDeliveryText } from '~/utils/format'
import { sanitizeRichTextHtml } from '~/utils/html'

interface ProductSpecsTabsProps {
  product: Product
  selectedPack?: string
}

export function ProductSpecsTabs({ product, selectedPack }: ProductSpecsTabsProps) {
  const [tab, setTab] = useState<'specs' | 'description' | 'delivery'>('specs')
  const { contact } = useStoreConfig()
  const freeThreshold = Math.max(0, Number(contact?.freeDeliveryThreshold ?? 0))
  const feePerKm = getDeliveryFeePerKm(contact)
  const maxDistanceKm = getMaxDeliveryDistanceKm(contact)
  const freeMaxKm = getFreeDeliveryMaxKm(contact)
  const deliveryDuration =
    contact?.deliveryDuration?.trim() ||
    contact?.workingHours?.deliveryDuration?.trim() ||
    '35-50 րոպե'
  const hasDiscount =
    product.price > 0 && Boolean(product.oldPrice && product.oldPrice > product.price)

  const specRows = [
    { label: 'Արտադրման երկիր', value: product.specs.origin },
    { label: 'Ապրանքանիշ', value: product.producer },
    { label: 'Քաշ / ծավալ', value: selectedPack || product.unit || product.specs.weight },
    { label: 'Պահպանման ժամկետ', value: product.specs.shelfLife },
    { label: 'Պահպանման պայմաններ', value: product.specs.storage },
    ...(product.specs.calories
      ? [{ label: 'Կալորիականություն', value: product.specs.calories }]
      : []),
    { label: 'Զեղչված ապրանք', value: hasDiscount ? 'Այո' : 'Ոչ' },
  ].filter((row) => typeof row.value === 'string' && row.value.trim().length > 0)

  return (
    <div className="mt-5">
      <div className="flex items-center gap-4 overflow-x-auto border-b border-[#ECECEC] sm:gap-6">
        {[
          { id: 'specs', label: 'Մանրամասներ' },
          { id: 'description', label: 'Նկարագրություն' },
          { id: 'delivery', label: 'Առաքում և վճարում' },
        ].map((item) => {
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`shrink-0 whitespace-nowrap border-b-2 pb-2.5 text-sm transition-colors ${
                active
                  ? 'border-[#0E9F5A] font-bold text-[#1E2F3B]'
                  : 'border-transparent font-medium text-[#8A949E] hover:text-[#253D4E]'
              }`}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      <div className="mt-4 text-sm text-[#4B5862]">
        {tab === 'specs' && (
          <div className="divide-y divide-[#F4F5F6] sm:divide-y-0">
            {specRows.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline justify-between gap-3 py-2 text-xs sm:text-[13px]"
              >
                <span className="min-w-0 text-[#8A949E] sm:shrink-0">{row.label}</span>
                <span
                  aria-hidden="true"
                  className="hidden flex-1 border-b border-dotted border-[#E2E8F0] sm:block"
                />
                <span className="min-w-0 break-words text-right font-medium text-[#1E2F3B]">{row.value}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'description' && (
          <div className="space-y-2 text-xs leading-relaxed text-[#4B5862] sm:text-sm">
            {product.description && (
              <div
                className="[&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_p]:my-1"
                dangerouslySetInnerHTML={{
                  __html: sanitizeRichTextHtml(
                    formatDescriptionForPack(
                      product.description,
                      product.unit,
                      selectedPack ?? product.unit,
                    ),
                  ),
                }}
              />
            )}
            <p>
              Ապրանքը անցնում է ամենօրյա որակի վերահսկողություն «Plus-Minus» սուպերմարկետի
              պահեստներում՝ ապահովելով թարմ տեսք և համային լավագույն հատկանիշներ։
            </p>
          </div>
        )}

        {tab === 'delivery' && (
          <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed sm:text-sm">
            <li>
              Առաքման արժեքը հաշվարկվում է ըստ քարտեզի ճանապարհային հեռավորության՝{' '}
              <strong>{formatDram(feePerKm)}/կմ</strong> (մինչև {maxDistanceKm} կմ)։
            </li>
            {freeThreshold > 0 && (
              <li>
                {freeDeliveryText(freeThreshold)}
                {freeMaxKm ? ` (մինչև ${freeMaxKm} կմ)` : ''}։
              </li>
            )}
            <li>Արագ առաքում {deliveryDuration}-ում · Վճարումը՝ կանխիկ կամ քարտով։</li>
          </ul>
        )}
      </div>
    </div>
  )
}
