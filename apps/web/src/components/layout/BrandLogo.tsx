import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import logoImg from '~/assets/logo.webp'
import { useStoreConfig } from '~/context/StoreConfigContext'
import { useLiveSiteLogoUrl } from '~/store/siteLogoStore'

interface BrandLogoProps {
  compact?: boolean
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  const { logoUrl } = useStoreConfig()
  const liveLogoUrl = useLiveSiteLogoUrl()
  const resolvedSrc = (liveLogoUrl !== undefined ? liveLogoUrl : logoUrl) || logoImg
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const src = failedSrc === resolvedSrc ? logoImg : resolvedSrc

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
