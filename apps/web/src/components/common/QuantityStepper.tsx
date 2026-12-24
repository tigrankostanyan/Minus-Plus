import { Minus, Plus } from 'lucide-react'

interface QuantityStepperProps {
  quantity: number
  maxReached?: boolean
  minReached?: boolean
  disabled?: boolean
  size?: 'xs' | 'sm' | 'md' | 'lg'
  variant?: 'mint' | 'pill'
  onDecrement: () => void
  onIncrement: () => void
}

const SIZE_CLASSES = {
  xs: {
    wrap: 'h-8',
    btn: 'px-2',
    icon: 'h-3 w-3',
    label: 'min-w-5 text-xs',
  },
  sm: {
    wrap: 'h-8.5 sm:h-9',
    btn: 'px-2 sm:px-2.5',
    icon: 'h-3 w-3 sm:h-3.5 sm:w-3.5',
    label: 'min-w-5 text-xs sm:min-w-6',
  },
  md: {
    wrap: 'h-9',
    btn: 'px-2.5',
    icon: 'h-3.5 w-3.5',
    label: 'min-w-6 text-xs',
  },
  lg: {
    wrap: 'h-11',
    btn: 'px-2.5 min-[360px]:px-3.5',
    icon: 'h-4 w-4',
    label: 'min-w-6 text-sm min-[360px]:min-w-8',
  },
}

export function QuantityStepper({
  quantity,
  maxReached = false,
  minReached = false,
  disabled = false,
  size = 'md',
  variant = 'mint',
  onDecrement,
  onIncrement,
}: QuantityStepperProps) {
  const s = SIZE_CLASSES[size]
  const isPill = variant === 'pill'

  return (
    <div
      className={`inline-flex ${s.wrap} shrink-0 items-center ${
        isPill
          ? 'rounded-[8px] border border-[#E5E9E7] bg-white text-[#1E2F3B] shadow-[0_1px_2px_rgba(30,47,59,0.03)]'
          : 'rounded-[8px] border border-[#BCE3C9] bg-[#F3FBF7] text-[#253D4E]'
      }`}
    >
      <button
        type="button"
        disabled={disabled || minReached}
        onClick={onDecrement}
        aria-label="Պակասեցնել քանակը"
        className={`flex h-full items-center ${s.btn} transition-colors disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent ${
          isPill
            ? 'rounded-[7px] text-[#1E2F3B] hover:bg-[#F3FBF7] hover:text-[#0E9F5A]'
            : 'rounded-l-[7px] text-[#0E9F5A] hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white'
        }`}
      >
        <Minus className={s.icon} />
      </button>

      <span className={`${s.label} text-center font-extrabold`}>{quantity}</span>

      <button
        type="button"
        disabled={disabled || maxReached}
        onClick={onIncrement}
        aria-label="Ավելացնել քանակը"
        className={`flex h-full items-center ${s.btn} transition-colors disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent ${
          isPill
            ? 'rounded-[7px] text-[#1E2F3B] hover:bg-[#F3FBF7] hover:text-[#0E9F5A]'
            : 'rounded-r-[7px] text-[#0E9F5A] hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white'
        }`}
      >
        <Plus className={s.icon} />
      </button>
    </div>
  )
}
