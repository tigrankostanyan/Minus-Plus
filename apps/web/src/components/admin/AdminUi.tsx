import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { validateImageFile } from '~/utils/imageFile'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, ImagePlus, Trash2, X } from 'lucide-react'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import { useVisualViewportBox } from '~/hooks/useVisualViewportBox'
import { ADMIN_INPUT_CLASS } from './AdminFormControls'

export type PillTone = 'emerald' | 'amber' | 'sky' | 'rose' | 'slate'

const PILL_STYLES: Record<PillTone, string> = {
  emerald: 'bg-[#E6FCF1] text-[#0E9F5A] border-[#A7F3D0]/80',
  amber: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]/80',
  sky: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]/80',
  rose: 'bg-[#FFF1F2] text-[#E11D48] border-[#FECDD3]/80',
  slate: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
}

export function StatusPill({
  tone = 'slate',
  children,
}: {
  tone?: PillTone
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${PILL_STYLES[tone]}`}
    >
      {children}
    </span>
  )
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = 'emerald',
}: {
  label: string
  value: string | number
  hint?: string
  icon: ReactNode
  tone?: 'emerald' | 'sky' | 'amber' | 'violet'
}) {
  const iconBg = {
    emerald: 'bg-[#E6FCF1] text-[#0E9F5A]',
    sky: 'bg-[#EFF6FF] text-[#2563EB]',
    amber: 'bg-[#FFFBEB] text-[#D97706]',
    violet: 'bg-[#F5F3FF] text-[#7C3AED]',
  }[tone]

  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-[0_12px_34px_rgba(15,23,42,0.07)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#64748B]">{label}</p>
          <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#1A2433]">
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-[#64748B]">{hint}</p>}
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconBg}`}
        >
          {icon}
        </div>
      </div>
    </div>
  )
}

export interface BreadcrumbItem {
  label: string
  onClick?: () => void
}

export function AdminBreadcrumbs({
  items,
  className = '',
}: {
  items: BreadcrumbItem[]
  className?: string
}) {
  if (items.length === 0) return null
  return (
    <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-1.5 text-xs ${className}`}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1
        return (
          <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />}
            {!isLast && item.onClick ? (
              <button
                type="button"
                onClick={item.onClick}
                className="rounded-lg px-1.5 py-0.5 font-medium text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0E9F5A]"
              >
                {item.label}
              </button>
            ) : (
              <span
                aria-current={isLast ? 'page' : undefined}
                className={`px-1 py-0.5 ${
                  isLast ? 'font-bold text-[#1A2433]' : 'font-medium text-[#64748B]'
                }`}
              >
                {item.label}
              </span>
            )}
          </span>
        )
      })}
    </nav>
  )
}

export function AdminPagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number
  totalPages: number
  onPageChange: (nextPage: number) => void
}) {
  if (totalPages <= 1) return null

  const pages: Array<number | 'ellipsis'> = []
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i)
  } else {
    pages.push(1)
    if (page > 3) pages.push('ellipsis')
    const start = Math.max(2, page - 1)
    const end = Math.min(totalPages - 1, page + 1)
    for (let i = start; i <= end; i++) pages.push(i)
    if (page < totalPages - 2) pages.push('ellipsis')
    pages.push(totalPages)
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] px-6 py-4">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        <span>Նախորդ</span>
      </button>

      <div className="flex items-center gap-1">
        {pages.map((item, idx) =>
          item === 'ellipsis' ? (
            <span key={`e-${idx}`} className="px-2 text-xs text-[#94A3B8]">
              ...
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-semibold transition-colors ${
                item === page
                  ? 'bg-[#10B468] text-white shadow-xs'
                  : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#1A2433]'
              }`}
            >
              {item}
            </button>
          ),
        )}
      </div>

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <span>Հաջորդ</span>
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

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
  // Keep last open content so closing animation never flashes empty "«»" text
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

export function ImageUploadField({
  label,
  previewUrl,
  imageUrl,
  onImageUrlChange,
  onFileChange,
  onClearFile,
  selectedFileName,
}: {
  label: string
  previewUrl?: string
  imageUrl: string
  onImageUrlChange: (url: string) => void
  onFileChange: (file: File | null) => void
  onClearFile?: () => void
  selectedFileName?: string | null
}) {
  const inputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  const handleClear = () => {
    setFileError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    onClearFile?.()
  }

  return (
    <div className="space-y-2">
      <span className="block text-xs font-semibold text-[#374151]">{label}</span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Նախադիտում"
              className="h-full w-full object-cover"
            />
          ) : (
            <ImagePlus className="h-6 w-6 text-[#9CA3AF]" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={inputId}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#A8EDCC] bg-[#F3FDF8] px-3 py-1.5 text-xs font-semibold text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1]"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Ընտրել նկար համակարգչից</span>
            </label>
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null
                const fileProblem = file ? validateImageFile(file) : null
                if (fileProblem) {
                  setFileError(fileProblem)
                  e.target.value = ''
                  onFileChange(null)
                  return
                }
                setFileError(null)
                onFileChange(file)
              }}
            />
            {selectedFileName && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#F3F4F6] px-2 py-1 text-[11px] font-medium text-[#374151]">
                <span className="max-w-[160px] truncate">{selectedFileName}</span>
                {onClearFile && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="text-[#6B7280] hover:text-rose-600"
                    aria-label="Հեռացնել ընտրված ֆայլը"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            )}
          </div>
          {fileError && <p className="text-[11px] font-semibold text-rose-600">{fileError}</p>}
          <input
            type="text"
            inputMode="url"
            value={imageUrl}
            onChange={(e) => onImageUrlChange(e.target.value)}
            placeholder="Կամ տեղադրեք նկարի հղում (https://... կամ /images/...)"
            className={ADMIN_INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  )
}

const ADMIN_DATE_FORMATTER = new Intl.DateTimeFormat('hy-AM', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const ADMIN_DATE_SHORT_FORMATTER = new Intl.DateTimeFormat('hy-AM', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

export function formatAdminDate(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return ADMIN_DATE_FORMATTER.format(new Date(iso))
  } catch {
    return String(iso).slice(0, 16)
  }
}

export function formatAdminDateShort(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return ADMIN_DATE_SHORT_FORMATTER.format(new Date(iso))
  } catch {
    return String(iso).slice(0, 10)
  }
}
