import type { AdminCategory } from '~/services/adminApi'
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  AdminCheckbox,
} from './AdminFormControls'
import { AdminModal } from './AdminUi'
import { ImageCropEditor } from './ImageCropEditor'
import { SubcategoriesSection } from './categoryForm/SubcategoriesSection'
import { useCategoryForm } from './categoryForm/useCategoryForm'

interface CategoryFormModalProps {
  open: boolean
  onClose: () => void
  category: AdminCategory | null
  onSaved: (saved: AdminCategory) => void
}

export function CategoryFormModal({
  open,
  onClose,
  category,
  onSaved,
}: CategoryFormModalProps) {
  const form = useCategoryForm({ open, category, onSaved, onClose })

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title={form.isEdit ? 'Խմբագրել կատեգորիան' : 'Նոր կատեգորիա'}
      subtitle="Կատեգորիայի անվանումը, նկարը և ենթակատեգորիաները"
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
            form="category-form"
            disabled={form.saving}
            className="rounded-lg bg-[#10B468] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
          >
            {form.saving ? 'Պահպանվում է...' : 'Պահպանել'}
          </button>
        </>
      }
    >
      <form id="category-form" onSubmit={form.handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className={ADMIN_LABEL_CLASS}>Անվանում *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => form.handleNameChange(e.target.value)}
              placeholder="Կաթնամթերք և ձու"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div className="flex items-end pb-0.5">
            <div className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3.5 py-2.5">
              <AdminCheckbox
                variant="switch"
                checked={form.isActive}
                onChange={form.setIsActive}
                label="Ակտիվ է"
                className="w-full"
              />
            </div>
          </div>
        </div>

        <ImageCropEditor
          label="Կատեգորիայի նկար * (1:1 քառակուսի կադր)"
          aspectRatio={1}
          outputWidth={800}
          outputHeight={800}
          maxFrameWidthClass="max-w-[280px]"
          sourceUrl={form.activePreviewUrl || ''}
          onFileSelected={form.setImageFile}
          selectedFileName={form.imageFile?.name}
          onTransformChange={form.setCropDirty}
          exportRef={form.cropExportRef}
        />

        <SubcategoriesSection
          subcategories={form.subcategories}
          setSubcategories={form.setSubcategories}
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
