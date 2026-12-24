import { Link } from '@tanstack/react-router'
import { ArrowRight, BadgePercent, CheckCircle2, Store, Truck } from 'lucide-react'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import { DEAL_CARD_IMAGE, type AboutPrinciple } from './aboutContent'

const PRINCIPLE_ICONS = [BadgePercent, Truck, Store]

interface AboutPhilosophyAndCtaProps {
  philosophyEyebrow: string
  philosophyTitle: string
  philosophyDescription: string
  dealCardEyebrow: string
  dealCardTitle: string
  principles: AboutPrinciple[]
  ctaBadge: string
  ctaTitle: string
  ctaDescription: string
  phone: string
  telHref: string | undefined
}

export function AboutPhilosophyAndCta({
  philosophyEyebrow,
  philosophyTitle,
  philosophyDescription,
  dealCardEyebrow,
  dealCardTitle,
  principles,
  ctaBadge,
  ctaTitle,
  ctaDescription,
  phone,
  telHref,
}: AboutPhilosophyAndCtaProps) {
  return (
    <>
      <div id="how-we-work" className="mt-14 scroll-mt-24 sm:mt-20">
        <RevealOnScroll as="section" aria-labelledby="about-philosophy-heading">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
              <span
                aria-hidden="true"
                className="mb-3 block h-[2.5px] w-8 rounded-[6px] bg-[#10B468]"
              />
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#0E9F5A] uppercase">
                {philosophyEyebrow}
              </p>
              <h2
                id="about-philosophy-heading"
                className="mt-3 text-2xl font-extrabold leading-[1.18] tracking-[-0.02em] text-[#17252D] sm:text-4xl"
              >
                {philosophyTitle}
              </h2>
              {philosophyDescription && (
                <p className="mt-4 max-w-md text-sm leading-relaxed text-[#53626B] sm:text-[15px]">
                  {philosophyDescription}
                </p>
              )}

              {dealCardTitle && (
                <Link
                  to="/shop"
                  search={{ tab: 'deals' }}
                  className="group mt-7 flex items-center gap-3.5 rounded-[10px] border border-[#F1E2C6] bg-[#FDF5E6] p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E5CF9F] hover:shadow-[0_12px_26px_-14px_rgba(145,105,35,0.28)]"
                >
                  <img
                    src={DEAL_CARD_IMAGE}
                    alt={dealCardEyebrow || dealCardTitle}
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="h-12 w-12 shrink-0 rounded-[8px] border border-white object-cover shadow-xs"
                  />
                  <div className="min-w-0">
                    {dealCardEyebrow && (
                      <p className="text-[11px] font-bold text-[#0E9F5A]">{dealCardEyebrow}</p>
                    )}
                    <p className="mt-0.5 text-xs font-extrabold leading-snug text-[#1A2433] transition-colors group-hover:text-[#0E9F5A] sm:text-[13px]">
                      {dealCardTitle}
                    </p>
                  </div>
                </Link>
              )}
            </div>

            <div className="space-y-4 lg:col-span-7">
              {principles.map((item, idx) => {
                const Icon = PRINCIPLE_ICONS[idx] ?? CheckCircle2
                return (
                  <div
                    key={item.number}
                    className="group rounded-[12px] border border-[#E5ECE8] bg-[#FAFDFB] p-5 transition-all duration-200 hover:border-[#BCE3C9] hover:bg-[#F3FAF6]/80 hover:shadow-[0_14px_30px_-18px_rgba(16,120,72,0.18)] sm:p-6"
                  >
                    <div className="flex items-start gap-4 sm:gap-5">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-[#DEF7E9] text-[#0E9F5A] transition-colors group-hover:bg-[#10B468] group-hover:text-white">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="rounded-[6px] bg-[#E7FCF2] px-2 py-0.5 font-mono text-[11px] font-extrabold tracking-wider text-[#0E9F5A]">
                            {item.number}
                          </span>
                          <h3 className="text-[17px] font-extrabold leading-snug tracking-[-0.015em] text-[#17252D] sm:text-[19px]">
                            {item.title}
                          </h3>
                        </div>
                        <p className="text-sm leading-[1.75] text-[#53626B] sm:text-[14.5px]">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </RevealOnScroll>
      </div>

      <RevealOnScroll
        as="section"
        aria-labelledby="about-cta-heading"
        className="relative mt-16 overflow-hidden rounded-[10px] border border-[#F1E2C6] bg-gradient-to-r from-[#FDF4E3] via-[#FBF1DF] to-[#F8E9CE] p-7 sm:mt-20 sm:p-10 lg:p-12"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -bottom-24 h-64 w-64 rounded-full bg-[#F3D9A6]/45 blur-2xl"
        />

        <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
          <div className="max-w-xl space-y-3.5">
            <span className="inline-block rounded-[6px] bg-[#F0DDB8] px-3 py-1 text-[11px] font-bold text-[#4A3E1E]">
              {ctaBadge}
            </span>

            <h2
              id="about-cta-heading"
              className="text-2xl font-extrabold leading-[1.2] tracking-[-0.02em] text-[#1A2433] sm:text-3xl lg:text-[34px]"
            >
              {ctaTitle}
            </h2>

            {ctaDescription ? (
              <div className="space-y-2 text-sm leading-relaxed text-[#4F5D57] sm:text-[15px]">
                {ctaDescription
                  .split(/\n+/)
                  .map((p) => p.trim())
                  .filter(Boolean)
                  .map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-[#4F5D57] sm:text-[15px]">
                Հարցերի դեպքում մեր օպերատորները սիրով կօգնեն ձեզ
                {phone ? (
                  <>
                    {' '}
                    <a
                      href={telHref}
                      className="font-extrabold text-[#17252D] underline decoration-[#1FD37F] decoration-2 underline-offset-4 transition-colors hover:text-[#0E9F5A]"
                    >
                      {phone}
                    </a>{' '}
                    հեռախոսահամարով։
                  </>
                ) : (
                  '։'
                )}
              </p>
            )}
          </div>

          <div className="shrink-0">
            <Link to="/shop" className="btn-primary gap-2 px-7 py-3.5 text-sm sm:text-[15px]">
              <span>Սկսել գնումները</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </div>
      </RevealOnScroll>
    </>
  )
}
