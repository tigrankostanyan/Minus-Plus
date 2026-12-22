import { numberFieldError } from '~/utils/numberField'
import type { AdminDeal } from '~/services/adminApi'
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  AdminCheckbox,
  AdminSelect,
} from '../AdminFormControls'
import { AdminModal, ImageUploadField } from '../AdminUi'
import { useDealForm } from './useDealForm'

export function DealModal({
  open,
  onClose,
  deal,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  deal: AdminDeal | null
  onSaved: () => void
}) {
  const form = useDealForm({ open, deal, onSaved, onClose })
  const discountErr = numberFieldError(form.discountPercent, { min: 0, max: 99, label: 'Զեղչ' })

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={form.saving}
      title={form.isEdit ? 'Խմբագրել օրվա առաջարկը' : 'Նոր օրվա առաջարկ'}
      subtitle={
        form.isEdit
          ? 'Փոխեք զեղչի տոկոսը, ժամկետը և ակտիվության կարգավիճակը'
          : 'Ընտրեք ապրանքը, զեղչի տոկոսը և գործողության ժամկետը'
      }
      maxWidth="max-w-xl"
      footer={
        <>
          <button
            type="button"
            disabled={form.saving}
            onClick={onClose}
            className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] disabled:opacity-50"
          >
            Չեղարկել
          </button>
          <button
            type="submit"
            form="deal-form"
            disabled={form.saving}
            className="rounded-lg bg-[#10B468] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            {form.saving ? 'Պահպանվում է...' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="deal-form" onSubmit={form.handleSubmit} className="space-y-4">
        {form.isEdit ? (
          <div className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
            {form.existingImg && (
              <img
                src={form.existingImg}
                alt={form.name}
                className="h-11 w-11 shrink-0 rounded-lg border border-[#E5E7EB] bg-white object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#64748B]">Ապրանք</p>
              <p className="truncate text-sm font-bold text-[#1A2433]">{form.name}</p>
            </div>
          </div>
        ) : (
          <div>
            <span className={ADMIN_LABEL_CLASS}>Ապրանք *</span>
            <AdminSelect
              searchable
              value={form.productId}
              selectedLabel={form.selectedProductLabel}
              onSearchChange={form.setProductSearch}
              loading={form.loadingProducts}
              onChange={form.handleSelectProduct}
              ariaLabel="Ապրանք"
              placeholder="Որոնել կամ ընտրել ապրանքը"
              options={form.productOptions.map((p) => ({
                value: p.id,
                label: p.name,
                hint: `${p.price.toLocaleString('hy-AM')} ֏`,
              }))}
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className={ADMIN_LABEL_CLASS}>Զեղչ (%) *</label>
            <input
              type="number"
              required
              min={0}
              max={99}
              value={form.discountPercent}
              onChange={(e) => form.setDiscountPercent(e.target.value)}
              placeholder="20"
              aria-invalid={Boolean(discountErr)}
              className={ADMIN_INPUT_CLASS}
            />
            {discountErr && (
              <p role="alert" className="mt-1 text-[11px] font-semibold text-rose-600">
                {discountErr}
              </p>
            )}
          </div>
          <div>
            <label className={ADMIN_LABEL_CLASS}>Գործում է մինչև *</label>
            <input
              type="datetime-local"
              required
              value={form.endsAtInput}
              onChange={(e) => form.setEndsAtInput(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
        </div>

        {form.basePrice > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3.5 py-2.5 text-xs">
            <span className="font-medium text-[#374151]">
              Հին գին՝{' '}
              <span
                className={
                  form.validDiscount
                    ? 'font-semibold text-[#6B7280] line-through'
                    : 'font-bold text-[#1A2433]'
                }
              >
                {form.calculatedOldPrice.toLocaleString('hy-AM')} ֏
              </span>
            </span>
            <span className="font-bold text-[#0E9F5A]">
              Ակցիայի գին՝ {form.calculatedPrice.toLocaleString('hy-AM')} ֏
              {form.validDiscount ? ` (-${Math.round(form.parsedDiscount)}%)` : ''}
            </span>
          </div>
        )}

        {!form.isEdit && (
          <ImageUploadField
            label="Նկար"
            previewUrl={form.preview || form.imageUrl || form.existingImg}
            imageUrl={form.imageUrl}
            onImageUrlChange={form.setImageUrl}
            onFileChange={form.setImageFile}
            onClearFile={() => form.setImageFile(null)}
            selectedFileName={form.imageFile?.name}
          />
        )}

        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
          <AdminCheckbox
            variant="switch"
            checked={form.isActive}
            onChange={form.setIsActive}
            label="Ակտիվ է"
          />
        </div>

        {form.error && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
            {form.error}
          </p>
        )}
      </form>
    </AdminModal>
  )
}
