import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Trash2, X } from 'lucide-react'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import { useVisualViewportBox } from '~/hooks/useVisualViewportBox'

export function AdminModal({
  open,
  onClose,
  disableClose = false,
  title,
  subtitle,
  maxWidth = 'max-w-2xl',
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  disableClose?: boolean
  title: string
  subtitle?: string
  maxWidth?: string
  children: ReactNode
  footer?: ReactNode
}) {
  const [mounted, setMounted] = useState(open)
  const [visible, setVisible] = useState(false)

  useBodyScrollLock(open || mounted)
  const viewportBox = useVisualViewportBox(open || mounted)

  useEffect(() => {
    if (open) {
      setMounted(true)
      let innerRaf = 0
      const outerRaf = requestAnimationFrame(() => {
        innerRaf = requestAnimationFrame(() => setVisible(true))
      })
      return () => {
        cancelAnimationFrame(outerRaf)
        cancelAnimationFrame(innerRaf)
      }
    }
    setVisible(false)
    const timer = setTimeout(() => setMounted(false), 180)
    return () => clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableClose) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, disableClose, onClose])

  if (!mounted || typeof document === 'undefined') return null

  const handleClose = () => {
    if (!disableClose) onClose()
  }

  return createPortal(
    <div
      data-lenis-prevent
      className={`fixed inset-0 z-[100] transition-opacity duration-150 ease-out ${
        visible ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      <div
        aria-hidden="true"
        onClick={handleClose}
        className={`fixed -inset-y-40 inset-x-0 touch-none transition-opacity duration-150 ease-out ${
          visible ? 'bg-[#1A2433]/45 backdrop-blur-[4px]' : 'bg-[#1A2433]/0'
        }`}
      />
      <div
        onClick={handleClose}
        style={
          viewportBox
            ? { top: `${viewportBox.top}px`, height: `${viewportBox.height}px` }
            : undefined
        }
        className={`fixed inset-x-0 ${viewportBox ? '' : 'inset-y-0'} flex items-center justify-center overscroll-none p-3 sm:p-6`}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          className={`flex max-h-full w-full ${maxWidth} flex-col overflow-hidden rounded-xl border border-[#E2E8F0]/90 bg-white shadow-[0_24px_70px_-16px_rgba(15,23,42,0.28)] transition-[transform,opacity] duration-150 ease-out sm:max-h-[88dvh] ${
            visible
              ? 'translate-y-0 scale-100 opacity-100'
              : 'translate-y-2 scale-[0.98] opacity-0'
          }`}
        >
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#F1F5F9] px-6 py-4.5">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#1A2433] sm:text-lg">{title}</h3>
              {subtitle && (
                <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              disabled={disableClose}
              onClick={handleClose}
              aria-label="Փակել"
              className="shrink-0 rounded-lg p-1.5 text-[#94A3B8] transition-colors hover:bg-[#F1F5F9] hover:text-[#1A2433] disabled:pointer-events-none disabled:opacity-40"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="admin-modal-scroll flex-1 overflow-y-auto overscroll-contain px-6 py-5">
            {children}
          </div>

          {footer && (
            <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#F1F5F9] bg-[#F8FAFC]/80 px-6 py-4">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Ջնջել',
  loading = false,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmLabel?: string
  loading?: boolean
}) {
  // Keep last open content so closing animation never flashes empty text
  const snapshotRef = useRef({ title, description, confirmLabel })
  if (open) {
    snapshotRef.current = { title, description, confirmLabel }
  }
  const shown = open ? { title, description, confirmLabel } : snapshotRef.current
  const isBusy = open && loading

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      disableClose={isBusy}
      title={shown.title}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] transition-colors hover:bg-[#F9FAFB]"
          >
            Չեղարկել
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{isBusy ? 'Կատարվում է...' : shown.confirmLabel}</span>
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-[#4B5563]">{shown.description}</p>
    </AdminModal>
  )
}
