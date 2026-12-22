import type { AboutMetricItem } from '~/types/shop'
import { INPUT_CLASS, LABEL_CLASS, SectionTag } from './shared'

interface AboutMetricsSectionProps {
  metrics: AboutMetricItem[]
  onUpdateMetric: (idx: number, patch: Partial<AboutMetricItem>) => void
}

export function AboutMetricsSection({
  metrics,
  onUpdateMetric,
}: AboutMetricsSectionProps) {
  return (
    <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
      <SectionTag number="2" title="Թվային ցուցանիշներ — էջի մեջտեղի 3 սյունակները" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {metrics.map((metric, idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0E9F5A]">Ցուցանիշ #{idx + 1}</span>
              <span className="text-sm font-extrabold text-[#17252D] tabular-nums">
                {metric.value}
                <span className="text-[#1FD37F]">{metric.suffix}</span>
              </span>
            </div>

            <div>
              <label className={LABEL_CLASS}>Պիտակ</label>
              <input
                type="text"
                value={metric.eyebrow}
                onChange={(e) => onUpdateMetric(idx, { eyebrow: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-2.5">
              <div>
                <label className={LABEL_CLASS}>Թիվ / արժեք</label>
                <input
                  type="text"
                  value={metric.value}
                  onChange={(e) => onUpdateMetric(idx, { value: e.target.value })}
                  className={`${INPUT_CLASS} font-bold tabular-nums`}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Նշան</label>
                <input
                  type="text"
                  value={metric.suffix}
                  onChange={(e) => onUpdateMetric(idx, { suffix: e.target.value })}
                  placeholder="+, ֏"
                  className={`${INPUT_CLASS} text-center font-bold text-[#0E9F5A]`}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>Նկարագրություն</label>
              <textarea
                rows={3}
                value={metric.description}
                onChange={(e) => onUpdateMetric(idx, { description: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
