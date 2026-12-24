import type { AdminCategory, AdminProduct } from '~/services/adminApi'
import { AdminModal } from './AdminUi'
import { ProductBasicAndPricingFields } from './productForm/ProductBasicAndPricingFields'
import { ProductMediaSection } from './productForm/ProductMediaSection'
import { ProductMetaAndFlagsSection } from './productForm/ProductMetaAndFlagsSection'
import { ProductVariantsSection } from './productForm/ProductVariantsSection'
import { useProductFormState } from './productForm/useProductFormState'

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

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={form.saving}
      title={form.isEdit ? 'Խմբագրել ապրանքը' : 'Նոր ապրանք'}
      subtitle="Լրացրեք ապրանքի հիմնական տվյալները, գինը և պահեստի մնացորդը"
      maxWidth="max-w-3xl"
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
      <form id="product-form" onSubmit={form.handleSubmit} className="space-y-4">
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

        <ProductMediaSection
          slides={form.slideState.slides}
          activeSlide={form.slideState.activeSlide}
          activeSourceUrl={form.slideState.activeSourceUrl}
          imageUrl={fields.imageUrl}
          onImageUrlChange={(v) => setField('imageUrl', v)}
          onSelectSlide={form.slideState.handleSelectSlide}
          onActiveFileSelected={form.slideState.handleActiveFileSelected}
          onAddGallerySlides={form.slideState.handleAddGallerySlides}
          onRemoveSlide={(slide) => {
            const removedIdx = form.slideState.slides.findIndex((s) => s.key === slide.key)
            form.slideState.handleRemoveSlide(slide)
            if (slide.role === 'gallery' && removedIdx > 0 && fields.variants.length > 0) {
              const nextMaxIdx = Math.max(0, form.slideState.slides.length - 2)
              const remapped = fields.variants.map((v) => {
                const nextIndices = Array.from(
                  new Set(
                    v.slideIndices
                      .filter((i) => i !== removedIdx)
                      .map((i) => (i > removedIdx ? i - 1 : i))
                      .map((i) => Math.min(i, nextMaxIdx)),
                  ),
                )
                const safeIndices = nextIndices.length > 0 ? nextIndices : [0]
                return {
                  ...v,
                  slideIndices: safeIndices,
                  slideIndex: safeIndices[0],
                }
              })
              setField('variants', remapped)
            }
          }}
          onCropDirtyChange={form.slideState.setCropDirty}
          cropExportRef={form.slideState.cropExportRef}
          addSlideInputRef={form.slideState.addSlideInputRef}
        />

        <ProductVariantsSection
          variants={fields.variants}
          slides={form.slideState.slides}
          imageUrl={fields.imageUrl}
          onChange={(next) => {
            setField('variants', next)
            if (next.length > 0) {
              const totalStock = next.reduce(
                (sum, v) => sum + Math.max(0, Math.trunc(Number(v.stock) || 0)),
                0,
              )
              setField('stock', String(totalStock))
            }
          }}
          onSelectSlide={form.slideState.handleSelectSlide}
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

      </form>
    </AdminModal>
  )
}
