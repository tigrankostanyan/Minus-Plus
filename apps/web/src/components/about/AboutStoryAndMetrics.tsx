import { Link } from '@tanstack/react-router'
import { ArrowRight, BadgePercent, ShoppingBag, Truck } from 'lucide-react'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import type { AboutMetric } from './aboutContent'

interface AboutStoryAndMetricsProps {
  storyParagraphs: string[]
  metrics: AboutMetric[]
}

const STORY_HIGHLIGHTS = [
  { icon: BadgePercent, title: 'Մատչելի գներ', subtitle: 'Առանց միջնորդների' },
  { icon: Truck, title: 'Արագ առաքում', subtitle: 'Ձեր նշված հասցեով' },
  { icon: ShoppingBag, title: 'Click & Collect', subtitle: 'Վերցրու խանութից' },
]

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
        <div>
          <span
            aria-hidden="true"
            className="mb-3 block h-[2.5px] w-8 rounded-[6px] bg-[#10B468]"
          />
          <p className="text-[11px] font-bold tracking-[0.14em] text-[#0E9F5A] uppercase">
            PlusMinus.am
          </p>
          <h2 className="mt-2 text-2xl font-extrabold leading-[1.2] tracking-[-0.02em] text-[#17252D] sm:text-[30px]">
            Մեր մասին — PlusMinus.am
          </h2>
        </div>

        <div className="space-y-4 text-[14.5px] leading-[1.78] text-[#45505E] sm:text-[15.5px]">
          {storyParagraphs.map((paragraph, idx) => (
            <p
              key={idx}
              className={idx === 0 ? 'text-[15.5px] font-medium text-[#2A3745] sm:text-[16.5px]' : undefined}
            >
              {paragraph}
            </p>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
          {STORY_HIGHLIGHTS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="flex items-center gap-3 rounded-[10px] border border-[#E5ECE8] bg-[#F3FAF6] px-3.5 py-3"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#DEF7E9] text-[#0E9F5A]">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-extrabold text-[#17252D]">{item.title}</p>
                  <p className="truncate text-[11.5px] text-[#5A6A73]">{item.subtitle}</p>
                </div>
              </div>
            )
          })}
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
            Ինչո՞ւ ընտրել մեզ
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
