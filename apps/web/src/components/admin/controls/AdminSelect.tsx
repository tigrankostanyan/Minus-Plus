import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search } from 'lucide-react'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import { SEARCH_MAX_LENGTH, normalizeSearchQuery } from '~/utils/searchValidation'
import {
  computePopoverStyle,
  popoverTransitionClass,
  useAnimatedPresence,
  usePopoverDismissAndReposition,
  type PopoverStyle,
} from './popover'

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
  placeholder = 'Ընտրեք…',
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

  const closeMenu = useCallback(() => setOpen(false), [])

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
  }, [open, searchable, updatePosition, clearSearchError])

  usePopoverDismissAndReposition(open, triggerRef, menuRef, closeMenu, updatePosition)

  const sizeClass =
    size === 'sm'
      ? 'rounded-lg px-3 py-1.5 text-xs font-medium'
      : 'rounded-lg px-3.5 py-2.5 text-[13.5px] font-medium'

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
            ? 'border-[#10B468] ring-3 ring-[#10B468]/12'
            : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
        } disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]`}
      >
        <span
          className={`min-w-0 truncate ${
            selected || selectedLabel ? 'text-[#1A2433]' : 'font-normal text-[#94A3B8]/70'
          }`}
        >
          {selected ? selected.label : selectedLabel || placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#94A3B8] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#10B468]' : ''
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
            className={`overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-[0_18px_45px_-12px_rgba(15,23,42,0.22)] ${popoverTransitionClass(visible, popoverStyle.bottom !== undefined)}`}
          >
            {searchable && (
              <div className="mb-1.5 border-b border-[#F1F5F9] px-1 pb-1.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    ref={searchRef}
                    name="selectSearch"
                    type="text"
                    maxLength={SEARCH_MAX_LENGTH}
                    aria-label={ariaLabel ? `Փնտրել՝ ${ariaLabel}` : 'Փնտրել'}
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
                    placeholder="Փնտրել…"
                    className={`w-full rounded-lg border bg-[#F8FAFC] py-1.5 pr-2.5 pl-8 text-xs text-[#1A2433] placeholder:text-[#94A3B8]/70 outline-none focus:bg-white ${
                      searchError
                        ? 'border-rose-400 focus:border-rose-500'
                        : 'border-[#E2E8F0] focus:border-[#10B468]'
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
                  Բեռնվում է…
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
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                        isSelected
                          ? 'bg-[#E6FCF1] font-semibold text-[#0E9F5A]'
                          : 'font-medium text-[#334155] hover:bg-[#F8FAFC] hover:text-[#1A2433]'
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                      {opt.hint && (
                        <span className="shrink-0 text-[11px] text-[#94A3B8]">
                          {opt.hint}
                        </span>
                      )}
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#0E9F5A]" />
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
