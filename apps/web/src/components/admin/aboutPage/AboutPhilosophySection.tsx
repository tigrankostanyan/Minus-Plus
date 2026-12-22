import type { AboutPrincipleItem } from '~/types/shop'
import { DEAL_CARD_IMAGE } from './constants'
import { INPUT_CLASS, LABEL_CLASS, SectionTag } from './shared'

interface AboutPhilosophySectionProps {
  philosophyEyebrow: string
  onPhilosophyEyebrowChange: (value: string) => void
  philosophyTitle: string
  onPhilosophyTitleChange: (value: string) => void
  philosophyDescription: string
  onPhilosophyDescriptionChange: (value: string) => void
  dealCardEyebrow: string
  onDealCardEyebrowChange: (value: string) => void
  dealCardTitle: string
  onDealCardTitleChange: (value: string) => void
  principles: AboutPrincipleItem[]
  onUpdatePrinciple: (idx: number, patch: Partial<AboutPrincipleItem>) => void
}

export function AboutPhilosophySection({
  philosophyEyebrow,
  onPhilosophyEyebrowChange,
  philosophyTitle,
  onPhilosophyTitleChange,
  philosophyDescription,
  onPhilosophyDescriptionChange,
  dealCardEyebrow,
  onDealCardEyebrowChange,
  dealCardTitle,
  onDealCardTitleChange,
  principles,
  onUpdatePrinciple,
}: AboutPhilosophySectionProps) {
  return (
    <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
      <SectionTag number="3" title="Սպասարկման տարբերակներ — 4 հիմնական ուղղությունները" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="space-y-4 lg:col-span-5">
          <div>
            <label className={LABEL_CLASS}>Բաժնի վերևի պիտակ</label>
            <input
              type="text"
              value={philosophyEyebrow}
              onChange={(e) => onPhilosophyEyebrowChange(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Բաժնի վերնագիր</label>
            <input
              type="text"
              value={philosophyTitle}
              onChange={(e) => onPhilosophyTitleChange(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Բաժնի նկարագրություն</label>
            <textarea
              rows={4}
              value={philosophyDescription}
              onChange={(e) => onPhilosophyDescriptionChange(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-3 rounded-xl border border-[#F1E2C6] bg-[#FDF5E6] p-4">
            <div className="flex items-center gap-3">
              <img
                src={DEAL_CARD_IMAGE}
                alt="Օրվա հատուկ առաջարկ"
                className="h-10 w-10 shrink-0 rounded-full border-2 border-white object-cover shadow-xs"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#17252D]">Հատուկ առաջարկի քարտ</p>
                <p className="text-[11px] text-[#64748B]">
                  Դատարկ թողնելու դեպքում քարտը կթաքցվի կայքից
                </p>
              </div>
            </div>
            <div>
              <label className={LABEL_CLASS}>Պիտակ</label>
              <input
                type="text"
                value={dealCardEyebrow}
                onChange={(e) => onDealCardEyebrowChange(e.target.value)}
                placeholder="Օրվա հատուկ առաջարկ"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Առաջարկի տեքստ</label>
              <input
                type="text"
                value={dealCardTitle}
                onChange={(e) => onDealCardTitleChange(e.target.value)}
                placeholder="Մինչև 50% զեղչ առաջին պատվերի դեպքում"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-7">
          {principles.map((item, idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-4"
            >
              <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-3">
                <div>
                  <label className={LABEL_CLASS}>Համար</label>
                  <input
                    type="text"
                    value={item.number}
                    onChange={(e) => onUpdatePrinciple(idx, { number: e.target.value })}
                    className={`${INPUT_CLASS} text-center font-mono font-extrabold text-[#0E9F5A]`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Վերնագիր</label>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => onUpdatePrinciple(idx, { title: e.target.value })}
                    className={`${INPUT_CLASS} font-bold`}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Նկարագրություն</label>
                <textarea
                  rows={2}
                  value={item.description}
                  onChange={(e) => onUpdatePrinciple(idx, { description: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
