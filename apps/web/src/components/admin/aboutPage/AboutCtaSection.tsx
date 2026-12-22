import { ArrowRight } from 'lucide-react'
import { INPUT_CLASS, LABEL_CLASS, SectionTag } from './shared'

interface AboutCtaSectionProps {
  ctaBadge: string
  onCtaBadgeChange: (value: string) => void
  ctaTitle: string
  onCtaTitleChange: (value: string) => void
  ctaDescription: string
  onCtaDescriptionChange: (value: string) => void
}

export function AboutCtaSection({
  ctaBadge,
  onCtaBadgeChange,
  ctaTitle,
  onCtaTitleChange,
  ctaDescription,
  onCtaDescriptionChange,
}: AboutCtaSectionProps) {
  return (
    <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
      <SectionTag number="4" title="Ստորին կոչի բաններ — էջի ամենաներքևի դեղնավուն հատվածը" />

      <div className="rounded-2xl border border-[#F1E2C6] bg-gradient-to-r from-[#FDF4E3] via-[#FBF1DF] to-[#F8E9CE] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="flex-1 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLASS}>Պիտակ</label>
                <input
                  type="text"
                  value={ctaBadge}
                  onChange={(e) => onCtaBadgeChange(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>Վերնագիր</label>
                <input
                  type="text"
                  value={ctaTitle}
                  onChange={(e) => onCtaTitleChange(e.target.value)}
                  className={`${INPUT_CLASS} font-bold`}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>
                Նկարագրություն (դատարկ թողնելու դեպքում ավտոմատ կցուցադրվի հեռախոսահամարը)
              </label>
              <textarea
                rows={3}
                value={ctaDescription}
                onChange={(e) => onCtaDescriptionChange(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="pointer-events-none shrink-0 select-none">
            <span className="inline-flex items-center gap-2 rounded-xl bg-[#10B468] px-5 py-2.5 text-xs font-bold text-white">
              <span>Սկսել գնումները</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
