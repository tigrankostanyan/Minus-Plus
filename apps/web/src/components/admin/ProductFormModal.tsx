import type { AdminCategory, AdminProduct } from '~/services/adminApi'
import { AdminModal } from './AdminUi'
import { ProductBasicAndPricingFields } from './productForm/ProductBasicAndPricingFields'
import { ProductMediaSection } from './productForm/ProductMediaSection'
import { ProductMetaAndFlagsSection } from './productForm/ProductMetaAndFlagsSection'
import { ProductVariantTabBar } from './productForm/ProductVariantTabBar'
import { VariantEditorPanel } from './productForm/VariantEditorPanel'
import { useProductFormState } from './productForm/useProductFormState'
import { getSlideThumbUrl, useProductVariantTabs } from './productForm/useProductVariantTabs'

export { slugifyArmenian } from './productForm/helpers'

interface ProductFormModalProps {
  open: boolean
  onClose: () => void
  product: AdminProduct | null
  categories: AdminCategory[]
  defaultCategorySlug?: string
  defaultSubcategorySlug?: string
  onSaved: () => void
}

export function ProductFormModal({
  open,
  onClose,
  product,
  categories,
  defaultCategorySlug,
  defaultSubcategorySlug,
  onSaved,
}: ProductFormModalProps) {
  const form = useProductFormState({
    open,
    product,
    categories,
    defaultCategorySlug,
    defaultSubcategorySlug,
    onSaved,
    onClose,
  })
  const { fields, setField } = form

  const variantTabs = useProductVariantTabs({
    open,
    productId: product?.id,
    variants: fields.variants,
    slides: form.slideState.slides,
    imageUrl: fields.imageUrl,
    onVariantsChange: (next) => setField('variants', next),
    onStockChange: (stock) => setField('stock', stock),
    onSelectSlide: form.slideState.handleSelectSlide,
  })

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={form.saving}
      title={form.isEdit ? 'Խմբագրել ապրանքը' : 'Նոր ապրանք'}
      subtitle="Լրացրեք հիմնական տվյալները կամ անցեք տարբերակների միջև՝ վերևի ներդիրներով"
      maxWidth="max-w-5xl"
      footer={
        <div className="flex w-full flex-col gap-3">
          {form.error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-600"
            >
              {form.error}
            </p>
          )}
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={form.saving}
              className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB]"
            >
              Չեղարկել
            </button>
            <button
              type="submit"
              form="product-form"
              disabled={form.saving}
              className="min-w-[180px] rounded-lg bg-[#10B468] px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
            >
              {form.saving
                ? 'Պահպանվում է…'
                : form.isEdit
                  ? 'Պահպանել փոփոխությունները'
                  : 'Ստեղծել ապրանք'}
            </button>
          </div>
        </div>
      }
    >
      <form id="product-form" onSubmit={form.handleSubmit}>
        <ProductVariantTabBar
          activeTab={variantTabs.activeTab}
          onSelectTab={variantTabs.handleSelectTab}
          variants={fields.variants}
          slides={form.slideState.slides}
          onAddVariant={variantTabs.handleAddVariant}
          onCreateFromAllSlides={variantTabs.handleCreateFromAllSlides}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left column: Images & slide cropper always visible on desktop */}
          <div className="lg:sticky lg:top-0 lg:col-span-5">
            <ProductMediaSection
              slides={form.slideState.slides}
              visibleSlideIndices={variantTabs.activeVariant?.slideIndices}
              sectionTitle={
                variantTabs.activeVariant
                  ? `«${variantTabs.activeVariant.label.trim() || `Տարբերակ ${(variantTabs.activeTab as number) + 1}`}»-ի նկարները (${variantTabs.activeVariant.slideIndices.length})`
                  : undefined
              }
              sectionColor={variantTabs.activeVariant?.color}
              variants={fields.variants}
              activeSlide={form.slideState.activeSlide}
              activeSourceUrl={form.slideState.activeSourceUrl}
              imageUrl={fields.imageUrl}
              onImageUrlChange={(v) => setField('imageUrl', v)}
              onSelectSlide={form.slideState.handleSelectSlide}
              onActiveFileSelected={form.slideState.handleActiveFileSelected}
              onAddGallerySlides={(e) => {
                form.slideState.handleAddGallerySlides(e, (addedIndices) => {
                  if (!variantTabs.activeVariant || addedIndices.length === 0) return
                  const nextIndices = Array.from(
                    new Set([...variantTabs.activeVariant.slideIndices, ...addedIndices]),
                  ).sort((a, b) => a - b)
                  variantTabs.handleUpdateActive({
                    slideIndices: nextIndices,
                    slideIndex: nextIndices[0] ?? 0,
                  })
                })
              }}
              onRemoveSlide={(slide, globalIdx) => {
                if (variantTabs.activeVariant && variantTabs.activeVariant.slideIndices.length > 1) {
                  const usedByOthers = fields.variants.some(
                    (v, i) => i !== variantTabs.activeTab && v.slideIndices.includes(globalIdx),
                  )
                  variantTabs.handleToggleSlide(globalIdx)
                  if (usedByOthers || slide.role === 'main') return
                }
                form.slideState.handleRemoveSlide(slide)
                if (slide.role === 'gallery') variantTabs.handleRemoveSlideRemap(globalIdx)
              }}
              onRestoreOriginal={form.slideState.handleRestoreActiveOriginal}
              onCropDirtyChange={form.slideState.setCropDirty}
              cropExportRef={form.slideState.cropExportRef}
              addSlideInputRef={form.slideState.addSlideInputRef}
            />
          </div>

          {/* Right column: Base product fields OR active variant editor */}
          <div className="space-y-4 lg:col-span-7">
            {variantTabs.activeVariant && typeof variantTabs.activeTab === 'number' ? (
              <VariantEditorPanel
                variant={variantTabs.activeVariant}
                index={variantTabs.activeTab}
                totalVariants={fields.variants.length}
                baseName={fields.name}
                basePrice={fields.price}
                baseCostPrice={fields.costPrice}
                baseUnit={fields.unit}
                slides={form.slideState.slides}
                imageUrl={fields.imageUrl}
                getSlideThumbUrl={getSlideThumbUrl}
                onUpdate={variantTabs.handleUpdateActive}
                onApplyToAll={variantTabs.handleApplyToAll}
                onToggleSlide={variantTabs.handleToggleSlide}
                onRemove={variantTabs.handleRemoveActive}
              />
            ) : (
              <>
                <ProductBasicAndPricingFields
                  name={fields.name}
                  onNameChange={(v) => setField('name', v)}
                  categories={categories}
                  categorySlug={fields.categorySlug}
                  onCategoryChange={form.handleCategoryChange}
                  subcategories={form.subcategories}
                  subcategorySlug={fields.subcategorySlug}
                  onSubcategoryChange={(v) => setField('subcategorySlug', v)}
                  price={fields.price}
                  onPriceChange={(v) => setField('price', v)}
                  priceError={form.priceError}
                  costPrice={fields.costPrice}
                  onCostPriceChange={(v) => setField('costPrice', v)}
                  discountPercent={fields.discountPercent}
                  onDiscountPercentChange={(v) => setField('discountPercent', v)}
                  discountError={form.discountError}
                  discountEndsAt={fields.discountEndsAt}
                  onDiscountEndsAtChange={(v) => setField('discountEndsAt', v)}
                  parsedDiscount={form.parsedDiscount}
                  hasValidDiscount={form.hasValidDiscount}
                  calculatedOldPrice={form.calculatedOldPrice}
                  calculatedFinalPrice={form.calculatedFinalPrice}
                  unit={fields.unit}
                  onUnitChange={(v) => setField('unit', v)}
                  stock={fields.stock}
                  onStockChange={(v) => setField('stock', v)}
                  stockError={form.stockError}
                  hasVariants={fields.variants.length > 0}
                  isActive={fields.isActive}
                  onIsActiveChange={(v) => setField('isActive', v)}
                />

                <ProductMetaAndFlagsSection
                  badgeType={fields.badgeType}
                  onBadgeTypeChange={(v) => setField('badgeType', v)}
                  badgeLabel={fields.badgeLabel}
                  onBadgeLabelChange={(v) => setField('badgeLabel', v)}
                  packOptionsText={fields.packOptionsText}
                  onPackOptionsTextChange={(v) => setField('packOptionsText', v)}
                  tagsText={fields.tagsText}
                  onTagsTextChange={(v) => setField('tagsText', v)}
                  description={fields.description}
                  onDescriptionChange={(v) => setField('description', v)}
                  isPopular={fields.isPopular}
                  onIsPopularChange={(v) => setField('isPopular', v)}
                  isFeatured={fields.isFeatured}
                  onIsFeaturedChange={(v) => setField('isFeatured', v)}
                  isTopSelling={fields.isTopSelling}
                  onIsTopSellingChange={(v) => setField('isTopSelling', v)}
                  isDealOfTheDay={fields.isDealOfTheDay}
                  onIsDealOfTheDayChange={(v) => setField('isDealOfTheDay', v)}
                  dealEndsAtHours={fields.dealEndsAtHours}
                  onDealEndsAtHoursChange={(v) => setField('dealEndsAtHours', v)}
                  specShelfLife={fields.specShelfLife}
                  onSpecShelfLifeChange={(v) => setField('specShelfLife', v)}
                  specStorage={fields.specStorage}
                  onSpecStorageChange={(v) => setField('specStorage', v)}
                />
              </>
            )}
          </div>
        </div>
      </form>
    </AdminModal>
  )
}
