import { useEffect, useRef, type RefObject } from 'react'

interface UseClickOutsideOptions {
  escape?: boolean
}

export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onClose: () => void,
  options?: UseClickOutsideOptions,
): void {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const handleEscape = options?.escape ?? true

  useEffect(() => {
    if (!active) return

    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        onCloseRef.current()
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current()
      }
    }

    document.addEventListener('pointerdown', onPointerDown)
    if (handleEscape) {
      document.addEventListener('keydown', onKeyDown)
    }

    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      if (handleEscape) {
        document.removeEventListener('keydown', onKeyDown)
      }
    }
  }, [ref, active, handleEscape])
}
