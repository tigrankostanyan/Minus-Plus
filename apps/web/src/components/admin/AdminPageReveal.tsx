import { useEffect, useState, type ReactNode } from 'react'
import logoImg from '~/assets/logo.webp'
import { useLiveSiteLogoUrl } from '~/store/siteLogoStore'

export function AdminLoaderView({
  label = 'Բեռնվում է...',
  fullScreen = false,
  fadingOut = false,
}: {
  label?: string
  fullScreen?: boolean
  fadingOut?: boolean
}) {
  const liveLogoUrl = useLiveSiteLogoUrl()
  const [logoFailed, setLogoFailed] = useState(false)
  const logoSrc = !logoFailed && liveLogoUrl ? liveLogoUrl : logoImg

  return (
    <div
      className={`flex flex-col items-center justify-center p-6 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        fullScreen ? 'min-h-screen bg-[#F4F7FA]' : 'min-h-[calc(100dvh-170px)]'
      } ${fadingOut ? 'scale-[0.97] opacity-0' : 'scale-100 opacity-100'}`}
    >
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-[#10B981]/15"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#10B981] border-r-[#10B981]/40"
          style={{ animationDuration: '900ms' }}
        />
        <img
          src={logoSrc}
          alt="Plus-Minus"
          onError={() => setLogoFailed(true)}
          className="h-9 w-auto object-contain select-none"
        />
      </div>

      <p className="mt-4 text-[13px] font-semibold tracking-tight text-[#475569]">
        {label}
      </p>

      <div className="mt-3 h-1 w-36 overflow-hidden rounded-full bg-[#E2E8F0]/80">
        <div className="admin-loader-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#34D399] via-[#10B981] to-[#059669]" />
      </div>
    </div>
  )
}

export function AdminPageReveal({
  loading,
  label = 'Բեռնվում է...',
  children,
}: {
  loading: boolean
  label?: string
  minDurationMs?: number
  children: ReactNode
}) {
  const [hasLoadedOnce, setHasLoadedOnce] = useState(!loading)

  useEffect(() => {
    if (!loading && !hasLoadedOnce) {
      setHasLoadedOnce(true)
    }
  }, [loading, hasLoadedOnce])

  if (!hasLoadedOnce) {
    return <AdminLoaderView label={label} />
  }

  return <div className="admin-page-enter">{children}</div>
}
