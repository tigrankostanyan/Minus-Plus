import { useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { useClickOutside } from '~/hooks/useClickOutside'

export interface SelectOption {
  value: string
  label: string
}

interface CustomSelectProps {
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  ariaLabel: string
  variant?: 'pill' | 'embedded'
  align?: 'left' | 'right'
}

export function CustomSelect({
  value,
  options,
  onChange,
  ariaLabel,
  variant = 'pill',
  align = 'left',
}: CustomSelectProps) {
  const [open, setOpen] = useState(false)
  const [hasOpened, setHasOpened] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const activeOption = options.find((opt) => opt.value === value) ?? options[0]

  useClickOutside(containerRef, open, () => setOpen(false))

  const triggerClass =
    variant === 'embedded'
      ? 'flex items-center gap-2 border-r border-[#ECECEC] pr-3 py-1 text-xs font-semibold text-[#253D4E] hover:text-[#0E9F5A] transition-[color,background-color,border-color,scale] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]'
      : 'flex h-8.5 w-full items-center justify-between gap-1 rounded-[8px] border border-[#ECECEC] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#253D4E] shadow-xs transition-[color,background-color,border-color,box-shadow,scale] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#BCE3C9] min-[360px]:gap-1.5 min-[360px]:px-2.5 sm:h-9 sm:w-auto sm:gap-2.5 sm:px-3.5 sm:text-xs'

  const dropdownPositionClass =
    variant === 'embedded'
      ? `mt-2.5 ${align === 'right' ? '-right-0.5' : '-left-0.5'}`
      : `mt-2 ${align === 'right' ? 'right-0' : 'left-0'}`

  return (
    <div ref={containerRef} className={variant === 'pill' ? 'relative w-full sm:w-auto' : undefined}>
      <button
        type="button"
        aria-label={activeOption?.label ? `${ariaLabel}՝ ${activeOption.label}` : ariaLabel}
        aria-expanded={open}
        onClick={() => {
          setHasOpened(true)
          setOpen((prev) => !prev)
        }}
        className={triggerClass}
      >
        <span className={variant === 'embedded' ? 'truncate max-w-[140px]' : 'min-w-0 truncate'}>
          {activeOption?.label}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#47525A] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#0E9F5A]' : ''
          }`}
        />
      </button>

      {(open || hasOpened) && (
        <div
          role="listbox"
          aria-hidden={!open}
          data-lenis-prevent
          className={`pm-thin-scroll absolute top-full z-50 max-h-72 min-w-52 max-w-[calc(100vw-2rem)] origin-top overflow-y-auto overscroll-contain rounded-[10px] border border-[#EAECEE] bg-white p-1.5 shadow-xl transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] sm:min-w-56 ${dropdownPositionClass} ${
            open
              ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
              : 'pointer-events-none invisible -translate-y-1.5 scale-95 opacity-0'
          }`}
        >
          {options.map((opt) => {
            const selected = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value)
                  setOpen(false)
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-left text-xs font-semibold transition-[color,background-color,border-color,scale] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  selected
                    ? 'bg-[#DEF9EC] text-[#0E9F5A]'
                    : 'text-[#253D4E] hover:bg-[#F3FBF7] hover:text-[#0E9F5A]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
