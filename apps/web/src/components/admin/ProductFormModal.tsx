import type { AdminCategory, AdminProduct } from '~/services/adminApi'
import { AdminModal } from './AdminUi'
import { ProductBasicAndPricingFields } from './productForm/ProductBasicAndPricingFields'
import { ProductMediaSection } from './productForm/ProductMediaSection'
import { ProductMetaAndFlagsSection } from './productForm/ProductMetaAndFlagsSection'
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
        <>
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
            className="rounded-lg bg-[#10B468] px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            {form.saving
              ? 'Պահպանվում է...'
              : form.isEdit
                ? 'Պահպանել փոփոխությունները'
                : 'Ստեղծել ապրանք'}
          </button>
        </>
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
          onRemoveSlide={form.slideState.handleRemoveSlide}
          onCropDirtyChange={form.slideState.setCropDirty}
          cropExportRef={form.slideState.cropExportRef}
          addSlideInputRef={form.slideState.addSlideInputRef}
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

        {form.error && (
          <p className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
            {form.error}
          </p>
        )}
      </form>
    </AdminModal>
  )
}
