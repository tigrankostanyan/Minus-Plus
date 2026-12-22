import { Check } from 'lucide-react'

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
              ? 'border-[#10B468] bg-[#10B468]'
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
              ? 'border-[#10B468] bg-[#10B468] text-white shadow-[0_2px_6px_-1px_rgba(16,185,129,0.45)]'
              : 'border-[#CBD5E1] bg-white group-hover:border-[#10B468]'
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
