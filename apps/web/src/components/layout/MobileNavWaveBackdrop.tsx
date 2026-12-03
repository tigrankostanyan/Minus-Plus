import { memo } from 'react'

const SINGLE_WAVE_MASK_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='56' viewBox='0 0 640 56' preserveAspectRatio='none'%3E%3Cpath d='M0,0 L301,0 C310,0 312,10 320,10 C328,10 330,0 339,0 L640,0 L640,56 L0,56 Z' fill='black'/%3E%3C/svg%3E")`

export const MobileNavWaveBackdrop = memo(function MobileNavWaveBackdrop({
  activeIndex,
}: {
  activeIndex: number
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-t-[20px]"
    >
      <div className="absolute inset-y-0 inset-x-3.5">
        <div
          style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
          className="flex h-full w-1/5 justify-center transition-transform duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        >
          <div className="relative h-full w-[640px] shrink-0">
            <div
              className="h-full w-full bg-white"
              style={{
                maskImage: SINGLE_WAVE_MASK_SVG,
                WebkitMaskImage: SINGLE_WAVE_MASK_SVG,
                maskSize: '640px 100%',
                WebkitMaskSize: '640px 100%',
                maskRepeat: 'no-repeat',
                WebkitMaskRepeat: 'no-repeat',
              }}
            />
            <span className="absolute top-0 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#1B7A4E] shadow-xs" />
          </div>
        </div>
      </div>

      <div className="absolute inset-0" style={{ clipPath: 'inset(0 20px 0 20px)' }}>
        <div className="absolute inset-y-0 inset-x-3.5">
          <div
            style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
            className="flex h-full w-1/5 justify-center transition-transform duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            <div className="relative h-full w-[640px] shrink-0">
              <svg
                width="640"
                height="11"
                viewBox="0 0 640 11"
                className="absolute left-0 top-0 block"
              >
                <path
                  d="M 0,0.5 L 301,0.5 M 339,0.5 L 640,0.5"
                  fill="none"
                  stroke="#BCE3C9"
                  strokeWidth="1"
                />
                <path
                  d="M 301,0.5 C 310,0.5 312,10 320,10 C 328,10 330,0.5 339,0.5"
                  fill="none"
                  stroke="#3BB77E"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute left-0 top-0 h-[20px] w-[20px] rounded-tl-[20px] border-l border-t border-[#BCE3C9]" />
      <div className="absolute right-0 top-0 h-[20px] w-[20px] rounded-tr-[20px] border-r border-t border-[#BCE3C9]" />
    </div>
  )
})
