import type { AboutShowcaseCard } from './aboutContent'

interface AboutHeroSectionProps {
  heroEyebrow: string
  heroTitle: string
  showcaseCards: AboutShowcaseCard[]
}

export function AboutHeroSection({
  heroEyebrow,
  heroTitle,
  showcaseCards,
}: AboutHeroSectionProps) {
  return (
    <section className="soft-reveal relative w-full overflow-hidden bg-white pt-10 pb-6 sm:pt-14 sm:pb-8 lg:pt-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[76%] sm:h-[78%]"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_75%_at_50%_18%,#ffffff_0%,rgba(255,255,255,0.92)_42%,rgba(214,247,230,0.72)_78%,rgba(167,243,208,0.88)_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(110,231,183,0.45)_0%,rgba(255,255,255,0)_26%,rgba(255,255,255,0)_74%,rgba(110,231,183,0.45)_100%)]" />
        <svg
          viewBox="0 0 1440 100"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-14 w-full sm:h-20"
          aria-hidden="true"
        >
          <path d="M0,38 C320,96 1120,96 1440,30 L1440,100 L0,100 Z" fill="#ffffff" />
        </svg>
      </div>

      <div className="relative mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="relative mx-auto max-w-2xl text-center">
          <div aria-hidden="true" className="pointer-events-none hidden sm:block">
            <span className="absolute top-6 left-2 h-3 w-3 rounded-full border-2 border-[#18222F] md:left-6" />
            <span className="absolute top-1 left-9 h-1.5 w-1.5 rounded-full bg-[#10B468]/70 md:left-14" />
            <span className="absolute top-10 left-0 h-1.5 w-1.5 rounded-full bg-[#34D399]/80 md:left-2" />
            <span className="absolute top-14 left-5 h-2 w-2 rounded-full bg-[#10B468]/45 md:left-9" />
            <span className="absolute top-4 -left-2 h-1.5 w-1.5 rounded-full bg-[#0E9F5A]/50 md:left-1" />
          </div>

          <div aria-hidden="true" className="pointer-events-none hidden sm:block">
            <svg
              viewBox="0 0 24 24"
              className="absolute -top-1 right-10 h-6 w-6 text-[#18222F] md:right-14"
              fill="currentColor"
            >
              <path d="M12 1C12.7 7.4 16.6 11.3 23 12C16.6 12.7 12.7 16.6 12 23C11.3 16.6 7.4 12.7 1 12C7.4 11.3 11.3 7.4 12 1Z" />
            </svg>
            <span className="absolute top-8 right-2 h-3.5 w-3.5 rounded-full border-2 border-[#10B468] md:right-4" />
            <span className="absolute top-15 right-8 h-2.5 w-2.5 rounded-full border-2 border-[#34D399] md:right-10" />
            <span className="absolute top-18 right-0 h-1.5 w-1.5 rounded-full bg-[#0E9F5A]/60" />
          </div>

          <h1 className="text-[36px] font-extrabold leading-none tracking-[-0.03em] text-[#18222F] sm:text-[46px] lg:text-[52px]">
            {heroEyebrow}
          </h1>

          <svg
            viewBox="0 0 220 18"
            fill="none"
            aria-hidden="true"
            className="mx-auto mt-2.5 h-4 w-[180px] sm:w-[220px]"
          >
            <path
              d="M8 14 C68 3, 152 3, 212 12"
              stroke="#10B468"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>

          <p className="mx-auto mt-4 max-w-xl text-[14.5px] font-medium leading-[1.68] text-[#3E4C59] sm:text-[16px]">
            {heroTitle || 'PlusMinus.am – Գները՝ մինուս, խնայողությունը՝ պլյուս։'}
          </p>
        </div>

        {showcaseCards.length > 0 && (
          <div className="mt-9 grid grid-cols-2 gap-3.5 sm:mt-11 sm:gap-5 lg:grid-cols-4">
            {showcaseCards.map((card, idx) => (
              <div
                key={card.label}
                className="group relative aspect-[16/10] overflow-hidden rounded-[10px] border-2 border-white bg-[#F3FAF6] shadow-[0_16px_34px_-14px_rgba(16,45,32,0.24)]"
              >
                <img
                  src={card.src}
                  alt={card.label}
                  width={700}
                  height={440}
                  decoding="async"
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F1F18]/75 via-[#0F1F18]/25 to-transparent px-3.5 pt-8 pb-3">
                  <span className="text-xs font-bold text-white sm:text-[13px]">{card.label}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
