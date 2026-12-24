import { memo } from 'react'

const SINGLE_WAVE_MASK_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1200' height='48' viewBox='0 0 1200 48'%3E%3Cpath d='M0,0 L569,0 C575,0 578,3.5 578,9 L578,12 Q578,25 591,25 L609,25 Q622,25 622,12 L622,9 C622,3.5 625,0 631,0 L1200,0 L1200,48 L0,48 Z' fill='black'/%3E%3C/svg%3E")`

export const MobileNavWaveBackdrop = memo(function MobileNavWaveBackdrop({
  activeIndex,
}: {
  activeIndex: number
}) {
  return (
    <div
      aria-hidden="true"
      style={{ overflow: 'hidden', maxWidth: '100%' }}
      className="pointer-events-none absolute inset-0 overflow-hidden drop-shadow-[0_-4px_12px_rgba(37,61,78,0.10)]"
    >
      <div
        style={{ overflow: 'hidden' }}
        className="relative h-full w-full overflow-hidden rounded-t-[10px]"
      >
        <div className="relative h-12 w-full">
          <div className="absolute inset-y-0 inset-x-4">
            <div
              style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
              className="flex h-full w-1/5 justify-center transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              <div className="relative h-full w-[1200px] shrink-0">
                <div
                  className="h-full w-full bg-white"
                  style={{
                    maskImage: SINGLE_WAVE_MASK_SVG,
                    WebkitMaskImage: SINGLE_WAVE_MASK_SVG,
                    maskSize: '1200px 48px',
                    WebkitMaskSize: '1200px 48px',
                    maskRepeat: 'no-repeat',
                    WebkitMaskRepeat: 'no-repeat',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="absolute inset-0" style={{ clipPath: 'inset(0 10px 0 10px)' }}>
            <div className="absolute inset-y-0 inset-x-4">
              <div
                style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
                className="flex h-full w-1/5 justify-center transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                <div className="relative h-full w-[1200px] shrink-0">
                  <svg
                    width="1200"
                    height="26"
                    viewBox="0 0 1200 26"
                    className="absolute left-0 top-0 block"
                  >
                    <path
                      d="M 0,0.5 L 569,0.5 M 631,0.5 L 1200,0.5"
                      fill="none"
                      stroke="#BCE3C9"
                      strokeWidth="1"
                    />
                    <path
                      d="M 569,0.5 C 575,0.5 578,3.5 578,9 L 578,12 Q 578,25 591,25 L 609,25 Q 622,25 622,12 L 622,9 C 622,3.5 625,0.5 631,0.5"
                      fill="none"
                      stroke="#1FD37F"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          <div className="absolute left-0 top-0 h-[10px] w-[10px] rounded-tl-[10px] border-l border-t border-[#BCE3C9]" />
          <div className="absolute right-0 top-0 h-[10px] w-[10px] rounded-tr-[10px] border-r border-t border-[#BCE3C9]" />
        </div>

        <div className="h-[env(safe-area-inset-bottom)] w-full bg-white" />
      </div>
    </div>
  )
})
