import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import { useVisualViewportBox } from '~/hooks/useVisualViewportBox'

interface ModalDialogProps {
  open: boolean
  onClose: () => void
  disableClose?: boolean
  returnFocusRef?: RefObject<HTMLElement | null>
  ariaLabel?: string
  ariaLabelledBy?: string
  overlayClassName?: string
  frameClassName?: string
  contentClassName?: string
  onKeyDown?: (e: KeyboardEvent) => void
  children: ReactNode
}

const DEFAULT_OVERLAY_CLASS = 'bg-black/45 backdrop-blur-xs'
const DEFAULT_FRAME_CLASS = 'flex items-center justify-center p-3 sm:p-4'

const EXIT_DURATION_MS = 220

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function ModalDialog({
  open,
  onClose,
  disableClose = false,
  returnFocusRef,
  ariaLabel,
  ariaLabelledBy,
  overlayClassName = DEFAULT_OVERLAY_CLASS,
  frameClassName = DEFAULT_FRAME_CLASS,
  contentClassName = 'flex w-full items-center justify-center',
  onKeyDown,
  children,
}: ModalDialogProps) {
  const [mounted, setMounted] = useState(open)
  const [visible, setVisible] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const returnFocusRefStable = useRef(returnFocusRef)
  returnFocusRefStable.current = returnFocusRef

  useBodyScrollLock(open || mounted)
  const viewportBox = useVisualViewportBox(open || mounted)

  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const disableCloseRef = useRef(disableClose)
  disableCloseRef.current = disableClose
  const onKeyDownRef = useRef(onKeyDown)
  onKeyDownRef.current = onKeyDown

  useEffect(() => {
    if (open) {
      setMounted(true)
      let raf2 = 0
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setVisible(true)
        })
      })
      return () => {
        cancelAnimationFrame(raf1)
        cancelAnimationFrame(raf2)
      }
    }

    setVisible(false)
    const timer = window.setTimeout(() => {
      setMounted(false)
    }, EXIT_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const focusRaf = requestAnimationFrame(() => {
      const container = dialogRef.current
      if (!container) return
      if (!container.contains(document.activeElement)) {
        const firstFocusable = container.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
        ;(firstFocusable ?? container).focus({ preventScroll: true })
      }
    })

    const handleKey = (e: KeyboardEvent) => {
      onKeyDownRef.current?.(e)
      if (!e.defaultPrevented && e.key === 'Escape' && !disableCloseRef.current) {
        onCloseRef.current()
        return
      }
      if (!e.defaultPrevented && e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => !el.hasAttribute('disabled') && el.getClientRects().length > 0)
        if (focusables.length === 0) {
          e.preventDefault()
          dialogRef.current.focus()
          return
        }
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKey)
    return () => {
      cancelAnimationFrame(focusRaf)
      document.removeEventListener('keydown', handleKey)
      const explicitTarget = returnFocusRefStable.current?.current
      const prev =
        explicitTarget && explicitTarget.isConnected
          ? explicitTarget
          : previousFocusRef.current
      if (prev && prev.isConnected) {
        prev.focus({ preventScroll: true })
      }
    }
  }, [open])

  if (!mounted || typeof document === 'undefined') return null

  const handleBackdropClick = () => {
    if (!disableClose) onClose()
  }

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      data-lenis-prevent
      className={`fixed inset-0 z-[60] ${visible ? '' : 'pointer-events-none'}`}
    >
      <div
        aria-hidden="true"
        onClick={handleBackdropClick}
        className={`fixed -inset-y-40 inset-x-0 touch-none transition-[background-color,backdrop-filter,-webkit-backdrop-filter] duration-200 ease-out ${
          visible ? overlayClassName : 'bg-black/0 backdrop-blur-[0px]'
        }`}
      />
      <div
        onClick={handleBackdropClick}
        style={
          viewportBox
            ? { top: `${viewportBox.top}px`, height: `${viewportBox.height}px` }
            : undefined
        }
        className={`fixed inset-x-0 ${viewportBox ? '' : 'inset-y-0'} overscroll-none ${frameClassName}`}
      >
        <div
          className={`max-h-full min-h-0 ${contentClassName} transition-[transform,opacity] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-2.5 scale-[0.97] opacity-0'
          }`}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
