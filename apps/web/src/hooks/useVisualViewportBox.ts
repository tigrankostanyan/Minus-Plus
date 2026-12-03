import { useEffect, useState } from 'react'

export interface VisualViewportBox {
  top: number
  height: number
}

export function useVisualViewportBox(active: boolean): VisualViewportBox | null {
  const [box, setBox] = useState<VisualViewportBox | null>(null)

  useEffect(() => {
    if (!active || typeof window === 'undefined' || !window.visualViewport) {
      setBox(null)
      return
    }

    const vv = window.visualViewport
    let rafId = 0
    const commit = () => {
      rafId = 0
      if (vv.scale <= 1.05 && (vv.offsetTop > 0 || window.innerHeight - vv.height > 80)) {
        const nextTop = Math.max(0, Math.round(vv.offsetTop))
        const nextHeight = Math.round(vv.height)
        setBox((prev) =>
          prev && prev.top === nextTop && prev.height === nextHeight
            ? prev
            : { top: nextTop, height: nextHeight },
        )
      } else {
        setBox((prev) => (prev === null ? prev : null))
      }
    }
    const update = () => {
      if (rafId !== 0) return
      rafId = requestAnimationFrame(commit)
    }

    commit()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    window.addEventListener('resize', update)

    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId)
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      setBox(null)
    }
  }, [active])

  return box
}
