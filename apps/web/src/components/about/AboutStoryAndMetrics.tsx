import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import type { AboutMetric } from './aboutContent'

interface AboutStoryAndMetricsProps {
  storyParagraphs: string[]
  metrics: AboutMetric[]
}

export function AboutStoryAndMetrics({
  storyParagraphs,
  metrics,
}: AboutStoryAndMetricsProps) {
  return (
    <RevealOnScroll
      as="section"
      aria-label="Մեր պատմությունը և ցուցանիշները"
      className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12"
    >
      <div className="space-y-5 lg:col-span-7">
        <p className="text-[11px] font-bold tracking-[0.14em] text-[#0E9F5A] uppercase">
          Մեր պատմությունը
        </p>
        <div className="space-y-4 text-[14.5px] leading-[1.78] text-[#45505E] sm:text-[15.5px]">
          {storyParagraphs.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <Link to="/shop" className="btn-primary gap-2 px-6 py-3 text-sm">
            <span>Բացահայտել տեսականին</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
          <a
            href="#how-we-work"
            className="inline-flex items-center px-2 py-2 text-sm font-bold text-[#18222F] transition-colors hover:text-[#0E9F5A]"
          >
            Ինչպես ենք աշխատում
          </a>
        </div>
      </div>

      <div className="lg:col-span-5">
        <div className="divide-y divide-[#E5ECE8] rounded-[10px] border border-[#E5ECE8] bg-[#FAFDFB] px-6 py-2">
          {metrics.map((metric, idx) => (
            <div key={`${metric.eyebrow}-${idx}`} className="space-y-1.5 py-5">
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#7D8C95] uppercase">
                {metric.eyebrow}
              </p>
              <p className="text-3xl font-extrabold tracking-[-0.03em] text-[#18222F] tabular-nums sm:text-[38px]">
                {metric.value}
                <span className="text-[#10B468]">{metric.suffix}</span>
              </p>
              <p className="text-xs leading-relaxed text-[#5A6A73] sm:text-[13.5px]">
                {metric.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </RevealOnScroll>
  )
}
