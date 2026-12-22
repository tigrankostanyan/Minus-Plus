import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { RevealOnScroll } from '~/components/common/RevealOnScroll'
import { DEAL_CARD_IMAGE, type AboutPrinciple } from './aboutContent'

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
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#0E9F5A] uppercase">
                {philosophyEyebrow}
              </p>
              <h2
                id="about-philosophy-heading"
                className="mt-3 text-2xl font-extrabold leading-[1.18] tracking-[-0.02em] text-[#17252D] sm:text-4xl"
              >
                {philosophyTitle}
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[#53626B] sm:text-[15px]">
                {philosophyDescription}
              </p>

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

            <div className="divide-y divide-[#E9EEEC] lg:col-span-7">
              {principles.map((item) => (
                <div
                  key={item.number}
                  className="flex items-start gap-5 py-7 first:pt-0 last:pb-0 sm:gap-7 sm:py-9"
                >
                  <span className="mt-1 shrink-0 font-mono text-sm font-extrabold tracking-wider text-[#1FD37F] sm:text-base">
                    {item.number}
                  </span>
                  <div className="space-y-2.5">
                    <h3 className="text-lg font-extrabold tracking-[-0.015em] text-[#17252D] sm:text-[22px]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-[1.75] text-[#53626B] sm:text-[15px]">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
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

            <p className="text-sm leading-relaxed text-[#4F5D57] sm:text-[15px]">
              {ctaDescription ? (
                ctaDescription
              ) : (
                <>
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
                </>
              )}
            </p>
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
