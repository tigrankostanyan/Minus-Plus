import { HelpCircle, Loader2, Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import { ConfirmDialog } from '~/components/admin/AdminUi'
import { useAdminDeliveryFaq } from './useAdminDeliveryFaq'

export function DeliveryFaqManager() {
  const faq = useAdminDeliveryFaq()

  return (
    <section className="space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2F0] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[#E7FCF2] px-1.5 text-[11px] font-extrabold text-[#0E9F5A]">
            3
          </span>
          <div>
            <h3 className="text-sm font-bold text-[#1A2433]">
              Հաճախ տրվող հարցեր — «Առաքում» էջ (/delivery)
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Բոլոր հարցերն ու պատասխանները պահվում են բազայում և անմիջապես թարմացվում կայքի
              «Առաքում» էջի ՀՏՀ բաժնում։
            </p>
          </div>
        </div>

        {!faq.adding && (
          <button
            type="button"
            onClick={faq.startAdding}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B468] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0E9F5A]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Ավելացնել հարց</span>
          </button>
        )}
      </div>

      {faq.adding && (
        <div className="space-y-3 rounded-xl border border-[#A8EDCC] bg-[#F3FDF8] p-4">
          <p className="text-xs font-bold text-[#0E9F5A]">Նոր հարցի ավելացում</p>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Հարց *
            </label>
            <input
              type="text"
              maxLength={500}
              value={faq.newQuestion}
              onChange={(e) => faq.setNewQuestion(e.target.value)}
              placeholder="Օր․ Ինչպե՞ս է իրականացվում առաքումը։"
              className="w-full rounded-lg border border-[#D1FAE5] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Պատասխան *
            </label>
            <textarea
              rows={3}
              maxLength={5000}
              value={faq.newAnswer}
              onChange={(e) => faq.setNewAnswer(e.target.value)}
              placeholder="Գրեք հարցի ամբողջական պատասխանը…"
              className="w-full rounded-lg border border-[#D1FAE5] bg-white px-3 py-2 text-sm leading-relaxed outline-none focus:border-[#10B468]"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={faq.saving}
              onClick={faq.cancelAdding}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-60"
            >
              <X className="h-3.5 w-3.5" />
              <span>Չեղարկել</span>
            </button>
            <button
              type="button"
              disabled={faq.saving}
              onClick={() => void faq.handleCreate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B468] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
            >
              {faq.saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{faq.saving ? 'Պահպանվում է…' : 'Պահպանել'}</span>
            </button>
          </div>
        </div>
      )}

      {faq.loading ? (
        <div className="flex min-h-[120px] items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[#10B468]" />
        </div>
      ) : faq.faqs.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#D1D5DB] bg-[#FAFAFB] px-4 py-10 text-center">
          <HelpCircle className="h-8 w-8 text-[#9CA3AF]" />
          <p className="text-xs font-medium text-[#6B7280]">
            Հաճախ տրվող հարցեր դեռ ավելացված չեն։
          </p>
          {!faq.adding && (
            <button
              type="button"
              onClick={faq.startAdding}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-4 py-2 text-xs font-bold text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Ավելացնել առաջին հարցը</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {faq.faqs.map((item, idx) => {
            const isEditing = faq.editingId === item.id

            if (isEditing) {
              return (
                <div
                  key={item.id}
                  className="space-y-3 rounded-xl border border-[#A8EDCC] bg-[#F3FDF8] p-4"
                >
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#374151]">
                      Հարց *
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={faq.editQuestion}
                      onChange={(e) => faq.setEditQuestion(e.target.value)}
                      className="w-full rounded-lg border border-[#D1FAE5] bg-white px-3 py-2 text-sm outline-none focus:border-[#10B468]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#374151]">
                      Պատասխան *
                    </label>
                    <textarea
                      rows={3}
                      maxLength={5000}
                      value={faq.editAnswer}
                      onChange={(e) => faq.setEditAnswer(e.target.value)}
                      className="w-full rounded-lg border border-[#D1FAE5] bg-white px-3 py-2 text-sm leading-relaxed outline-none focus:border-[#10B468]"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={faq.saving}
                      onClick={faq.cancelEditing}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Չեղարկել</span>
                    </button>
                    <button
                      type="button"
                      disabled={faq.saving}
                      onClick={() => void faq.handleUpdate()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B468] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0E9F5A] disabled:opacity-60"
                    >
                      {faq.saving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      <span>{faq.saving ? 'Պահպանվում է…' : 'Պահպանել'}</span>
                    </button>
                  </div>
                </div>
              )
            }

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-4 sm:flex-row sm:items-start"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-white px-1.5 text-[11px] font-bold text-[#64748B] shadow-2xs">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1A2433]">{item.question}</p>
                      <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#4B5563]">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
                  <button
                    type="button"
                    onClick={() => faq.startEditing(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] transition-colors hover:border-[#A8EDCC] hover:bg-[#F3FDF8] hover:text-[#0E9F5A]"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Խմբագրել</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => faq.setDeleteTarget(item)}
                    aria-label="Ջնջել հարցը"
                    className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition-colors hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(faq.deleteTarget)}
        title="Ջնջել հարցը"
        description={`Ջնջե՞լ «${faq.deleteTarget?.question ?? ''}» հարցը։ Այն այլևս չի ցուցադրվի «Առաքում» էջում։`}
        confirmLabel="Ջնջել"
        loading={faq.deleting}
        onConfirm={() => void faq.handleConfirmDelete()}
        onClose={() => faq.setDeleteTarget(null)}
      />
    </section>
  )
}
