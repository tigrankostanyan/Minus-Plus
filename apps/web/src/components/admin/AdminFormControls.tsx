import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { createPortal } from 'react-dom'
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import { SEARCH_MAX_LENGTH, normalizeSearchQuery } from '~/utils/searchValidation'

export const ADMIN_INPUT_CLASS =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[13.5px] text-[#0F172A] placeholder:font-normal placeholder:text-[#94A3B8]/65 outline-none transition-all hover:border-[#CBD5E1] focus:border-[#10B981] focus:ring-3 focus:ring-[#10B981]/12 disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]'

export const ADMIN_TEXTAREA_CLASS =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#0F172A] placeholder:font-normal placeholder:text-[#94A3B8]/65 outline-none transition-all hover:border-[#CBD5E1] focus:border-[#10B981] focus:ring-3 focus:ring-[#10B981]/12'

export const ADMIN_LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-[#475569]'

interface PopoverStyle {
  left: number
  width?: number
  top?: number
  bottom?: number
  maxHeight: number
}

function computePopoverStyle(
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

function useAnimatedPresence(open: boolean, durationMs = 200) {
  const [mounted, setMounted] = useState(open)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (open) {
      setMounted(true)
      let raf2 = 0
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

function popoverTransitionClass(visible: boolean, flippedUp: boolean): string {
  const closedShift = flippedUp ? 'translate-y-1.5' : '-translate-y-1.5'
  return `transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[transform,opacity] ${
    flippedUp ? 'origin-bottom' : 'origin-top'
  } ${
    visible
      ? 'translate-y-0 scale-100 opacity-100'
      : `pointer-events-none ${closedShift} scale-[0.97] opacity-0`
  }`
}

/* ─────────────────────────── AdminSelect ─────────────────────────── */

export interface AdminSelectOption {
  value: string
  label: string
  hint?: string
}

interface AdminSelectProps {
  value: string
  options: AdminSelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  selectedLabel?: string
  disabled?: boolean
  ariaLabel?: string
  size?: 'sm' | 'md'
  searchable?: boolean
  onSearchChange?: (query: string) => void
  loading?: boolean
  className?: string
}

export function AdminSelect({
  value,
  options,
  onChange,
  placeholder = 'Ընտրեք...',
  selectedLabel,
  disabled = false,
  ariaLabel,
  size = 'md',
  searchable = false,
  onSearchChange,
  loading = false,
  className = '',
}: AdminSelectProps) {
  const [open, setOpen] = useState(false)
  const { mounted, visible } = useAnimatedPresence(open, 200)
  const [query, setQuery] = useState('')
  const [popoverStyle, setPopoverStyle] = useState<PopoverStyle | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const {
    error: searchError,
    clearError: clearSearchError,
    sanitizeChange: sanitizeSelectSearchChange,
    sanitizeBlur: sanitizeSelectSearchBlur,
  } = useSearchValidation({ mode: 'default' })

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  )

  const filteredOptions = useMemo(() => {
    if (onSearchChange) return options
    const q = normalizeSearchQuery(query).toLowerCase()
    if (!q) return options
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.hint && opt.hint.toLowerCase().includes(q)),
    )
  }, [options, query, onSearchChange])

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return
    setPopoverStyle(computePopoverStyle(triggerRef.current, 280, 180, true))
  }, [])

  useEffect(() => {
    if (!open) {
      clearSearchError()
      return
    }
    updatePosition()
    setQuery('')
    clearSearchError()
    onSearchChange?.('')
    if (searchable) {
      requestAnimationFrame(() => searchRef.current?.focus())
    }

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false)
      }
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setOpen(false)
      }
    }

    let repositionRaf = 0
    const handleReposition = (e: Event) => {
      if (e.type === 'scroll' && menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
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
  }, [open, searchable, updatePosition, clearSearchError])

  const sizeClass =
    size === 'sm'
      ? 'rounded-xl px-3 py-1.5 text-xs font-medium'
      : 'rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium'

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev)
        }}
        className={`flex w-full items-center justify-between gap-2 border bg-white text-left outline-none transition-all ${sizeClass} ${
          open
            ? 'border-[#10B981] ring-3 ring-[#10B981]/12'
            : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
        } disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]`}
      >
        <span
          className={`min-w-0 truncate ${
            selected || selectedLabel ? 'text-[#0F172A]' : 'font-normal text-[#94A3B8]/70'
          }`}
        >
          {selected ? selected.label : selectedLabel || placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#94A3B8] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#10B981]' : ''
          }`}
        />
      </button>

      {mounted &&
        popoverStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={
              {
                position: 'fixed',
                left: popoverStyle.left,
                width: popoverStyle.width,
                top: popoverStyle.top,
                bottom: popoverStyle.bottom,
                zIndex: 130,
              } as CSSProperties
            }
            className={`overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-[0_18px_45px_-12px_rgba(15,23,42,0.22)] ${popoverTransitionClass(visible, popoverStyle.bottom !== undefined)}`}
          >
            {searchable && (
              <div className="mb-1.5 border-b border-[#F1F5F9] px-1 pb-1.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    ref={searchRef}
                    type="text"
                    maxLength={SEARCH_MAX_LENGTH}
                    aria-invalid={Boolean(searchError)}
                    value={query}
                    onBlur={() =>
                      sanitizeSelectSearchBlur(query, (val) => {
                        setQuery(val)
                        onSearchChange?.(normalizeSearchQuery(val))
                      })
                    }
                    onChange={(e) => {
                      sanitizeSelectSearchChange(e.target.value, (val) => {
                        setQuery(val)
                        onSearchChange?.(normalizeSearchQuery(val))
                      })
                    }}
                    placeholder="Փնտրել..."
                    className={`w-full rounded-xl border bg-[#F8FAFC] py-1.5 pr-2.5 pl-8 text-xs text-[#0F172A] placeholder:text-[#94A3B8]/70 outline-none focus:bg-white ${
                      searchError
                        ? 'border-rose-400 focus:border-rose-500'
                        : 'border-[#E2E8F0] focus:border-[#10B981]'
                    }`}
                  />
                </div>
                <SearchValidationAlert
                  variant="inline"
                  message={searchError}
                  className="mt-1.5"
                />
              </div>
            )}

            <div
              style={{
                maxHeight: Math.max(
                  120,
                  popoverStyle.maxHeight - (searchable ? (searchError ? 82 : 48) : 12),
                ),
              }}
              className="admin-modal-scroll space-y-0.5 overflow-y-auto"
            >
              {loading && filteredOptions.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-[#94A3B8]">
                  Բեռնվում է...
                </p>
              ) : filteredOptions.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-[#94A3B8]">
                  Տարբերակներ չկան
                </p>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value)
                        setOpen(false)
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                        isSelected
                          ? 'bg-[#ECFDF5] font-semibold text-[#059669]'
                          : 'font-medium text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                      {opt.hint && (
                        <span className="shrink-0 text-[11px] text-[#94A3B8]">
                          {opt.hint}
                        </span>
                      )}
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

/* ─────────────────────────── AdminCheckbox ─────────────────────────── */

interface AdminCheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
  description?: string
  variant?: 'checkbox' | 'switch'
  disabled?: boolean
  ariaLabel?: string
  className?: string
}

export function AdminCheckbox({
  checked,
  onChange,
  label,
  description,
  variant = 'checkbox',
  disabled = false,
  ariaLabel,
  className = '',
}: AdminCheckboxProps) {
  return (
    <button
      type="button"
      role={variant === 'switch' ? 'switch' : 'checkbox'}
      aria-checked={checked}
      aria-label={ariaLabel || label}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked)
      }}
      className={`group inline-flex items-center gap-2.5 text-left transition-opacity disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {variant === 'switch' ? (
        <span
          className={`relative inline-flex h-[22px] w-10 shrink-0 items-center rounded-full border transition-colors duration-200 ${
            checked
              ? 'border-[#10B981] bg-[#10B981]'
              : 'border-[#CBD5E1] bg-[#E2E8F0] group-hover:bg-[#CBD5E1]'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-200 ${
              checked ? 'translate-x-[19px]' : 'translate-x-[2px]'
            }`}
          />
        </span>
      ) : (
        <span
          className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[6px] border transition-all duration-150 ${
            checked
              ? 'border-[#10B981] bg-[#10B981] text-white shadow-[0_2px_6px_-1px_rgba(16,185,129,0.45)]'
              : 'border-[#CBD5E1] bg-white group-hover:border-[#10B981]'
          }`}
        >
          <Check
            className={`h-3 w-3 stroke-[3] transition-transform duration-150 ${
              checked ? 'scale-100' : 'scale-0'
            }`}
          />
        </span>
      )}

      {(label || description) && (
        <span className="min-w-0">
          {label && (
            <span className="block text-xs font-semibold text-[#334155]">
              {label}
            </span>
          )}
          {description && (
            <span className="block text-[11px] text-[#64748B]">
              {description}
            </span>
          )}
        </span>
      )}
    </button>
  )
}

/* ─────────────────────────── AdminColorPicker ─────────────────────────── */

const DEFAULT_COLOR_PRESETS = [
  '#3BB77E',
  '#10B981',
  '#059669',
  '#0EA5E9',
  '#2563EB',
  '#8B5CF6',
  '#F43F5E',
  '#F59E0B',
  '#EA580C',
  '#65A30D',
  '#F0ECE3',
  '#EAE4DC',
  '#FEF3C7',
  '#1E293B',
]

export function AdminColorPicker({
  value,
  onChange,
  presets = DEFAULT_COLOR_PRESETS,
  ariaLabel = 'Ընտրել գույն',
}: {
  value: string
  onChange: (hex: string) => void
  presets?: string[]
  ariaLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const { mounted, visible } = useAnimatedPresence(open, 200)
  const [popoverStyle, setPopoverStyle] = useState<PopoverStyle | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return
    setPopoverStyle(computePopoverStyle(triggerRef.current, 210, 232, false))
  }, [])

  useEffect(() => {
    if (!open) return
    updatePosition()

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        !triggerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setOpen(false)
      }
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setOpen(false)
      }
    }

    let repositionRaf = 0
    const handleReposition = (e: Event) => {
      if (e.type === 'scroll' && popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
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
  }, [open, updatePosition])

  return (
    <div className="flex items-center gap-2">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-10 w-12 shrink-0 items-center justify-center rounded-xl border bg-white p-1.5 transition-all ${
          open
            ? 'border-[#10B981] ring-3 ring-[#10B981]/12'
            : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
        }`}
      >
        <span
          className="h-full w-full rounded-lg border border-black/10"
          style={{ backgroundColor: value || '#3BB77E' }}
        />
      </button>

      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="#3BB77E"
        className={ADMIN_INPUT_CLASS}
      />

      {mounted &&
        popoverStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={
              {
                position: 'fixed',
                left: popoverStyle.left,
                width: 232,
                top: popoverStyle.top,
                bottom: popoverStyle.bottom,
                zIndex: 130,
              } as CSSProperties
            }
            className={`rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-[0_18px_45px_-12px_rgba(15,23,42,0.22)] ${popoverTransitionClass(visible, popoverStyle.bottom !== undefined)}`}
          >
            <p className="mb-2 text-[11px] font-semibold text-[#64748B]">
              Գույների պալիտրա
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {presets.map((hex) => {
                const selected = value.trim().toLowerCase() === hex.toLowerCase()
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={hex}
                    onClick={() => {
                      onChange(hex)
                      setOpen(false)
                    }}
                    className={`flex h-6 w-6 items-center justify-center rounded-lg border transition-transform hover:scale-110 ${
                      selected
                        ? 'border-[#0F172A] ring-2 ring-[#10B981]/40'
                        : 'border-black/10'
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {selected && (
                      <Check className="h-3 w-3 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

/* ─────────────────────────── AdminDatePicker ─────────────────────────── */

const HY_MONTHS = [
  'Հունվար',
  'Փետրվար',
  'Մարտ',
  'Ապրիլ',
  'Մայիս',
  'Հունիս',
  'Հուլիս',
  'Օգոստոս',
  'Սեպտեմբեր',
  'Հոկտեմբեր',
  'Նոյեմբեր',
  'Դեկտեմբեր',
]

const HY_WEEKDAYS = ['Երկ', 'Երք', 'Չոր', 'Հնգ', 'Ուրբ', 'Շաբ', 'Կիր']

function parseYmd(value: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!m) return null
  return {
    year: Number(m[1]),
    month: Number(m[2]) - 1,
    day: Number(m[3]),
  }
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function formatDisplayDate(value: string): string {
  const parsed = parseYmd(value)
  if (!parsed) return ''
  return `${String(parsed.day).padStart(2, '0')}.${String(parsed.month + 1).padStart(2, '0')}.${parsed.year}`
}

export function AdminDatePicker({
  value,
  onChange,
  placeholder = 'Ընտրել ամսաթիվ',
  ariaLabel = 'Ընտրել ամսաթիվ',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  ariaLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const { mounted, visible } = useAnimatedPresence(open, 200)
  const [popoverStyle, setPopoverStyle] = useState<PopoverStyle | null>(null)
  const parsedValue = useMemo(() => parseYmd(value), [value])

  const today = useMemo(() => new Date(), [])
  const [viewYear, setViewYear] = useState(
    () => parsedValue?.year ?? today.getFullYear(),
  )
  const [viewMonth, setViewMonth] = useState(
    () => parsedValue?.month ?? today.getMonth(),
  )

  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return
    setPopoverStyle(computePopoverStyle(triggerRef.current, 320, 276, false))
  }, [])

  useEffect(() => {
    if (!open) return
    const current = parseYmd(value)
    if (current) {
      setViewYear(current.year)
      setViewMonth(current.month)
    }
    updatePosition()

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        !triggerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setOpen(false)
      }
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setOpen(false)
      }
    }

    let repositionRaf = 0
    const handleReposition = (e: Event) => {
      if (e.type === 'scroll' && popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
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
  }, [open, updatePosition, value])

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const firstDayOffset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const displayText = formatDisplayDate(value)

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-[13.5px] outline-none transition-all ${
          open
            ? 'border-[#10B981] ring-3 ring-[#10B981]/12'
            : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
        } ${displayText ? 'pr-9' : ''}`}
      >
        <span
          className={`min-w-0 truncate ${
            displayText ? 'font-medium text-[#0F172A]' : 'font-normal text-[#94A3B8]/65'
          }`}
        >
          {displayText || placeholder}
        </span>
        {!displayText && <Calendar className="h-4 w-4 shrink-0 text-[#94A3B8]" />}
      </button>

      {displayText && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Մաքրել ամսաթիվը"
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-[#94A3B8] transition-colors hover:bg-[#F1F5F9] hover:text-[#475569]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      {mounted &&
        popoverStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={
              {
                position: 'fixed',
                left: popoverStyle.left,
                width: 276,
                top: popoverStyle.top,
                bottom: popoverStyle.bottom,
                zIndex: 130,
              } as CSSProperties
            }
            className={`rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_18px_45px_-12px_rgba(15,23,42,0.22)] ${popoverTransitionClass(visible, popoverStyle.bottom !== undefined)}`}
          >
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Նախորդ ամիս"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold text-[#0F172A]">
                {HY_MONTHS[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Հաջորդ ամիս"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-1.5 grid grid-cols-7 gap-1 text-center">
              {HY_WEEKDAYS.map((wd) => (
                <span key={wd} className="text-[10px] font-semibold text-[#94A3B8]">
                  {wd}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstDayOffset }).map((_, idx) => (
                <span key={`empty-${idx}`} />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1
                const isSelected =
                  parsedValue?.year === viewYear &&
                  parsedValue?.month === viewMonth &&
                  parsedValue?.day === day
                const isToday =
                  today.getFullYear() === viewYear &&
                  today.getMonth() === viewMonth &&
                  today.getDate() === day

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      onChange(formatYmd(viewYear, viewMonth, day))
                      setOpen(false)
                    }}
                    className={`flex h-8 w-full items-center justify-center rounded-xl text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#10B981] font-bold text-white shadow-xs'
                        : isToday
                          ? 'bg-[#ECFDF5] font-bold text-[#059669]'
                          : 'font-medium text-[#334155] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {day}
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-2.5">
              <button
                type="button"
                onClick={() => {
                  onChange(
                    formatYmd(
                      today.getFullYear(),
                      today.getMonth(),
                      today.getDate(),
                    ),
                  )
                  setOpen(false)
                }}
                className="text-[11px] font-semibold text-[#059669] hover:underline"
              >
                Այսօր
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
                className="text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A]"
              >
                Մաքրել
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
