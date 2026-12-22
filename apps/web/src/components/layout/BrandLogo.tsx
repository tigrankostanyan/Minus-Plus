import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import logoImg from '~/assets/logo.webp'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { useLiveSiteLogoUrl } from '~/store/siteLogoStore'

interface BrandLogoProps {
  compact?: boolean
  onGradient?: boolean
}

export function BrandLogo({ compact = false, onGradient = false }: BrandLogoProps) {
  const { logoUrl, contact } = useStoreConfig()
  const liveLogoUrl = useLiveSiteLogoUrl()
  const customSrc = (liveLogoUrl !== undefined ? liveLogoUrl : logoUrl) || null
  const resolvedSrc = customSrc || logoImg
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const src = failedSrc === resolvedSrc ? logoImg : resolvedSrc
  const showCustomOnGradient = Boolean(customSrc && failedSrc !== customSrc)

  if (onGradient) {
    return (
      <Link
        to="/"
        aria-label={`${contact?.companyName || 'Plus-Minus'} գլխավոր էջ`}
        className="group inline-flex shrink-0 items-center py-0.5 focus-visible:rounded-lg"
      >
        {showCustomOnGradient ? (
          <span className="inline-flex items-center rounded-[10px] bg-white/95 px-2.5 py-1 shadow-xs transition-transform duration-200 group-hover:scale-[1.03]">
            <img
              src={customSrc!}
              alt={contact?.companyName || 'Plus-Minus Սուպերմարկետ'}
              width={140}
              height={44}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              draggable={false}
              onError={() => {
                if (customSrc) setFailedSrc(customSrc)
              }}
              className="h-8 w-auto max-w-[140px] select-none object-contain min-[360px]:h-9 sm:h-10"
            />
          </span>
        ) : (
          <span
            style={{ fontFamily: "'Outfit Variable', 'Outfit', 'Plus Jakarta Sans', var(--font-sans)" }}
            className="select-none text-[22px] font-extrabold leading-none tracking-[-0.03em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.08)] transition-transform duration-200 group-hover:scale-[1.03] min-[360px]:text-[24px] sm:text-[27px] lg:text-[30px]"
          >
            Plus-Minus
          </span>
        )}
      </Link>
    )
  }

  return (
    <Link
      to="/"
      aria-label="Plus-Minus գլխավոր էջ"
      className="group inline-flex shrink-0 items-center focus-visible:rounded-lg"
    >
      <img
        src={src}
        alt="Plus-Minus Սուպերմարկետ"
        width={160}
        height={80}
        loading={compact ? 'lazy' : 'eager'}
        decoding="async"
        fetchPriority={compact ? undefined : 'high'}
        draggable={false}
        onError={() => {
          if (src !== logoImg) setFailedSrc(resolvedSrc)
        }}
        className={`w-auto shrink-0 select-none object-contain transition-transform duration-200 group-hover:scale-[1.03] ${
          compact
            ? 'h-11 sm:h-[52px]'
            : 'h-10 min-[340px]:h-11 min-[576px]:h-12 sm:h-[54px] lg:h-[60px]'
        }`}
      />
    </Link>
  )
}
