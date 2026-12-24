import { memo, useEffect, useRef, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import { scrollPageToTop } from '~/lib/smoothScroll'

export const ScrollToTopButton = memo(function ScrollToTopButton() {
  const [visible, setVisible] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const lastLiftRef = useRef<number>(-1)

  useEffect(() => {
    let rafId = 0
    const update = () => {
      rafId = 0
      const y = window.scrollY
      setVisible(y > 400)
      const docHeight = document.documentElement.scrollHeight
      const remaining = Math.max(0, docHeight - (y + window.innerHeight))
      const lift = Math.max(0, Math.min(56, 56 - remaining))
      if (lift !== lastLiftRef.current) {
        lastLiftRef.current = lift
        wrapperRef.current?.style.setProperty('--pm-stt-lift', `${lift.toFixed(1)}px`)
      }
    }
    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <div
      ref={wrapperRef}
      className="pointer-events-none fixed bottom-[calc(82px+env(safe-area-inset-bottom))] left-3 z-40 min-[576px]:bottom-5 min-[576px]:left-4 min-[576px]:[transform:translate3d(0,calc(var(--pm-stt-lift,0px)*-1),0)]"
    >
      <button
        type="button"
        onClick={() => scrollPageToTop()}
        aria-label="Վերադառնալ վերև"
        aria-hidden={!visible}
        tabIndex={visible ? 0 : -1}
        className={`pm-btn-gradient flex h-11 w-11 items-center justify-center rounded-[10px] text-white shadow-[0_8px_20px_-4px_rgba(16,180,104,0.45)] active:scale-95 ${
          visible
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <ArrowUp className="h-5 w-5 stroke-[2.2]" />
      </button>
    </div>
  )
})
