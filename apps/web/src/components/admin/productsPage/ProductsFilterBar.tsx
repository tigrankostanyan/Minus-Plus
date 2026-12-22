import { ChevronRight, RotateCcw } from 'lucide-react'
import { AdminSelect } from '~/components/admin/AdminFormControls'
import type { AdminCategory } from '~/services/adminApi'

interface SubcategoryOption {
  slug: string
  name: string
  itemCount: number
}

interface ProductsFilterBarProps {
  categories: AdminCategory[]
  totalCatalogCount: number
  total: number
  mainCategoryFilter: string
  onMainCategoryChange: (val: string) => void
  availableSubcategories: SubcategoryOption[]
  subcategorySelectDisabled: boolean
  effectiveSubcategoryFilter: string
  mainCategoryCount: number
  onSubcategoryChange: (val: string) => void
  statusFilter: string
  onStatusChange: (val: string) => void
  sectionFilter: string
  onSectionChange: (val: string) => void
  hasActiveFilters: boolean
  onResetFilters: () => void
}

export function ProductsFilterBar({
  categories,
  totalCatalogCount,
  total,
  mainCategoryFilter,
  onMainCategoryChange,
  availableSubcategories,
  subcategorySelectDisabled,
  effectiveSubcategoryFilter,
  mainCategoryCount,
  onSubcategoryChange,
  statusFilter,
  onStatusChange,
  sectionFilter,
  onSectionChange,
  hasActiveFilters,
  onResetFilters,
}: ProductsFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 border-b border-[#E5E7EB] bg-[#FAFAFB] px-6 py-3">
      <div className="min-w-[200px] flex-1 sm:max-w-[240px]">
        <AdminSelect
          size="sm"
          searchable
          value={mainCategoryFilter}
          ariaLabel="Գլխավոր կատեգորիա"
          onChange={onMainCategoryChange}
          options={[
            {
              value: 'all',
              label: 'Բոլոր կատեգորիաները',
              hint: String(totalCatalogCount || total),
            },
            ...categories.map((cat) => ({
              value: cat.slug,
              label: cat.name,
              hint: String(cat.itemCount),
            })),
          ]}
        />
      </div>

      <ChevronRight
        aria-hidden="true"
        className="hidden h-4 w-4 shrink-0 text-[#94A3B8] sm:block"
      />

      <div className="min-w-[200px] flex-1 sm:max-w-[250px]">
        <AdminSelect
          size="sm"
          searchable={availableSubcategories.length > 5}
          disabled={subcategorySelectDisabled}
          value={subcategorySelectDisabled ? '' : effectiveSubcategoryFilter}
          placeholder={
            mainCategoryFilter === 'all'
              ? 'Նախ ընտրեք կատեգորիա'
              : 'Ենթակատեգորիաներ չկան'
          }
          ariaLabel="Ենթակատեգորիա"
          onChange={onSubcategoryChange}
          options={
            subcategorySelectDisabled
              ? []
              : [
                  {
                    value: 'all',
                    label: 'Բոլոր ենթակատեգորիաները',
                    hint: String(mainCategoryCount),
                  },
                  ...availableSubcategories.map((sub) => ({
                    value: sub.slug,
                    label: sub.name,
                    hint: String(sub.itemCount),
                  })),
                ]
          }
        />
      </div>

      <div className="min-w-[180px] sm:w-[195px]">
        <AdminSelect
          size="sm"
          value={statusFilter}
          ariaLabel="Ֆիլտրել ըստ կարգավիճակի"
          onChange={onStatusChange}
          options={[
            { value: 'all', label: 'Բոլոր կարգավիճակները' },
            { value: 'active', label: 'Ակտիվ' },
            { value: 'draft', label: 'Սևագիր' },
            { value: 'low-stock', label: 'Քիչ մնացորդ (≤5)' },
            { value: 'out-of-stock', label: 'Սպառված (0)' },
          ]}
        />
      </div>

      <div className="min-w-[190px] sm:w-[215px]">
        <AdminSelect
          size="sm"
          value={sectionFilter}
          ariaLabel="Գլխավոր էջի բաժին"
          onChange={onSectionChange}
          options={[
            { value: 'all', label: 'Գլխավոր էջի բոլոր բաժինները' },
            { value: 'popular', label: 'Պահանջված ապրանքներ' },
            { value: 'featured', label: 'Ընտրված / Առաջարկվող' },
            { value: 'topSelling', label: 'Ամենավաճառվող' },
            { value: 'deal', label: 'Օրվա առաջարկ' },
          ]}
        />
      </div>

      <button
        type="button"
        onClick={onResetFilters}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
          hasActiveFilters
            ? 'border-[#A8EDCC] bg-[#E6FCF1] text-[#0E9F5A] hover:bg-[#E6FCF1]'
            : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
        }`}
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span>{hasActiveFilters ? 'Մաքրել ֆիլտրերը' : 'Տեսնել բոլորը'}</span>
      </button>
    </div>
  )
}
