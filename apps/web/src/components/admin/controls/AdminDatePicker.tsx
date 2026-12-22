import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { createPortal } from 'react-dom'
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react'
import {
  computePopoverStyle,
  popoverTransitionClass,
  useAnimatedPresence,
  usePopoverDismissAndReposition,
  type PopoverStyle,
} from './popover'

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

  const closePopover = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const current = parseYmd(value)
    if (current) {
      setViewYear(current.year)
      setViewMonth(current.month)
    }
    updatePosition()
  }, [open, updatePosition, value])

  usePopoverDismissAndReposition(open, triggerRef, popoverRef, closePopover, updatePosition)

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
        className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-3.5 py-2.5 text-left text-[13.5px] outline-none transition-all ${
          open
            ? 'border-[#10B468] ring-3 ring-[#10B468]/12'
            : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
        } ${displayText ? 'pr-9' : ''}`}
      >
        <span
          className={`min-w-0 truncate ${
            displayText ? 'font-medium text-[#1A2433]' : 'font-normal text-[#94A3B8]/65'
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
            className={`rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_18px_45px_-12px_rgba(15,23,42,0.22)] ${popoverTransitionClass(visible, popoverStyle.bottom !== undefined)}`}
          >
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Նախորդ ամիս"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#1A2433]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold text-[#1A2433]">
                {HY_MONTHS[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Հաջորդ ամիս"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#1A2433]"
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
                    className={`flex h-8 w-full items-center justify-center rounded-lg text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#10B468] font-bold text-white shadow-xs'
                        : isToday
                          ? 'bg-[#E6FCF1] font-bold text-[#0E9F5A]'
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
                className="text-[11px] font-semibold text-[#0E9F5A] hover:underline"
              >
                Այսօր
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
                className="text-[11px] font-semibold text-[#64748B] hover:text-[#1A2433]"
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
