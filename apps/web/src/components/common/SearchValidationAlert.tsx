import { AlertCircle } from 'lucide-react'

interface SearchValidationAlertProps {
  message: string | null
  variant?: 'floating' | 'inline'
  className?: string
}

export function SearchValidationAlert({
  message,
  variant = 'floating',
  className = '',
}: SearchValidationAlertProps) {
  if (!message) return null

  const baseClass =
    variant === 'inline'
      ? 'flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700'
      : 'admin-popover-enter absolute left-0 top-full z-50 mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-md'

  return (
    <div role="alert" aria-live="polite" className={`${baseClass} ${className}`.trim()}>
      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
      <span>{message}</span>
    </div>
  )
}
