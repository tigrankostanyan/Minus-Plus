import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import {
  computePopoverStyle,
  popoverTransitionClass,
  useAnimatedPresence,
  usePopoverDismissAndReposition,
  type PopoverStyle,
} from './popover'
import { ADMIN_INPUT_CLASS } from './styles'

const DEFAULT_COLOR_PRESETS = [
  '#10B468',
  '#10B468',
  '#0E9F5A',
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

  const closePopover = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (open) updatePosition()
  }, [open, updatePosition])

  usePopoverDismissAndReposition(open, triggerRef, popoverRef, closePopover, updatePosition)

  return (
    <div className="flex items-center gap-2">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-10 w-12 shrink-0 items-center justify-center rounded-lg border bg-white p-1.5 transition-all ${
          open
            ? 'border-[#10B468] ring-3 ring-[#10B468]/12'
            : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
        }`}
      >
        <span
          className="h-full w-full rounded-lg border border-black/10"
          style={{ backgroundColor: value || '#10B468' }}
        />
      </button>

      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="#10B468"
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
            className={`rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-[0_18px_45px_-12px_rgba(15,23,42,0.22)] ${popoverTransitionClass(visible, popoverStyle.bottom !== undefined)}`}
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
                        ? 'border-[#1A2433] ring-2 ring-[#10B468]/40'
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
