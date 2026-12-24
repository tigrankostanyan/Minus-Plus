interface ProductImagePlaceholderProps {
  label?: string
  compact?: boolean
  className?: string
}

export function ProductImagePlaceholder({
  label,
  compact = false,
  className = '',
}: ProductImagePlaceholderProps) {
  return (
    <div
      role="img"
      aria-label={label || 'Նկար առկա չէ'}
      className={`flex h-full w-full flex-col items-center justify-center bg-[#F5F7F6] text-[#94A3B8] ${
        compact ? 'gap-0 p-1' : 'gap-2 p-4'
      } ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={compact ? 'h-5 w-5 shrink-0' : 'h-10 w-10 shrink-0'}
      >
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </svg>
      {label && !compact && (
        <span className="text-center text-xs font-medium text-[#64748B]">{label}</span>
      )}
    </div>
  )
}
