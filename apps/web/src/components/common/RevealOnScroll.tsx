import { useEffect, useRef, useState, type ReactNode } from 'react'

interface RevealOnScrollProps {
  children: ReactNode
  className?: string
  delayMs?: number
  as?: 'div' | 'section' | 'article'
  'aria-labelledby'?: string
  'aria-label'?: string
}

let sharedObserver: IntersectionObserver | null = null
const revealCallbacks = new WeakMap<Element, () => void>()

function getSharedRevealObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === 'undefined') return null
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = revealCallbacks.get(entry.target)
            if (cb) {
              revealCallbacks.delete(entry.target)
              sharedObserver?.unobserve(entry.target)
              cb()
            }
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' },
    )
  }
  return sharedObserver
}

export function RevealOnScroll({
  children,
  className = '',
  delayMs = 0,
  as: Tag = 'div',
  'aria-labelledby': ariaLabelledBy,
  'aria-label': ariaLabel,
}: RevealOnScrollProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = getSharedRevealObserver()
    if (!observer) return

    if (el.getBoundingClientRect().top <= window.innerHeight * 0.94) {
      return
    }

    setHidden(true)
    revealCallbacks.set(el, () => setHidden(false))
    observer.observe(el)

    return () => {
      revealCallbacks.delete(el)
      observer.unobserve(el)
    }
  }, [])

  return (
    <Tag
      ref={ref}
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      style={!hidden && delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`pm-reveal ${hidden ? 'pm-reveal-hidden' : ''} ${className}`.trim()}
    >
      {children}
    </Tag>
  )
}
