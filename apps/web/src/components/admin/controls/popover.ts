import { useEffect, useState, type RefObject } from 'react'

export interface PopoverStyle {
  left: number
  width?: number
  top?: number
  bottom?: number
  maxHeight: number
}

export function computePopoverStyle(
  triggerEl: HTMLElement,
  desiredHeight: number,
  minWidth?: number,
  matchTriggerWidth = true,
): PopoverStyle {
  const rect = triggerEl.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const gap = 6
  const margin = 12

  const width = matchTriggerWidth
    ? Math.max(rect.width, minWidth ?? 0)
    : Math.min(minWidth ?? 280, vw - margin * 2)
  const clampedWidth = Math.min(width, vw - margin * 2)
  const left = Math.max(margin, Math.min(rect.left, vw - clampedWidth - margin))

  const spaceBelow = vh - rect.bottom - margin - gap
  const spaceAbove = rect.top - margin - gap
  const flipUp = spaceBelow < Math.min(desiredHeight, 210) && spaceAbove > spaceBelow

  if (flipUp) {
    return {
      left,
      width: clampedWidth,
      bottom: vh - rect.top + gap,
      maxHeight: Math.max(140, Math.min(desiredHeight, spaceAbove)),
    }
  }

  return {
    left,
    width: clampedWidth,
    top: rect.bottom + gap,
    maxHeight: Math.max(140, Math.min(desiredHeight, spaceBelow)),
  }
}

export function useAnimatedPresence(open: boolean, durationMs = 200) {
  const [mounted, setMounted] = useState(open)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (open) {
      setMounted(true)
      let raf2 = 0
      // Double-rAF ensures the closed state paints before transitioning to open
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true))
      })
      return () => {
        cancelAnimationFrame(raf1)
        if (raf2) cancelAnimationFrame(raf2)
      }
    }
    setVisible(false)
    const timer = window.setTimeout(() => setMounted(false), durationMs)
    return () => window.clearTimeout(timer)
  }, [open, durationMs])

  return { mounted, visible }
}

export function popoverTransitionClass(visible: boolean, flippedUp: boolean): string {
  const closedShift = flippedUp ? 'translate-y-1.5' : '-translate-y-1.5'
  return `transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[transform,opacity] ${
    flippedUp ? 'origin-bottom' : 'origin-top'
  } ${
    visible
      ? 'translate-y-0 scale-100 opacity-100'
      : `pointer-events-none ${closedShift} scale-[0.97] opacity-0`
  }`
}

export function usePopoverDismissAndReposition(
  open: boolean,
  triggerRef: RefObject<HTMLElement | null>,
  popoverRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  updatePosition: () => void,
) {
  useEffect(() => {
    if (!open) return

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        !triggerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        onClose()
      }
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }

    let repositionRaf = 0
    const handleReposition = (e: Event) => {
      if (
        e.type === 'scroll' &&
        popoverRef.current &&
        e.target instanceof Node &&
        popoverRef.current.contains(e.target)
      ) {
        return
      }
      if (repositionRaf !== 0) return
      repositionRaf = requestAnimationFrame(() => {
        repositionRaf = 0
        updatePosition()
      })
    }

    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKey, true)
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)
    return () => {
      if (repositionRaf !== 0) cancelAnimationFrame(repositionRaf)
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKey, true)
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [open, triggerRef, popoverRef, onClose, updatePosition])
}
