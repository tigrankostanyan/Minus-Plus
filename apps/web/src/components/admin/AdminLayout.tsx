import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useAdminAuth, useAdminLive } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import { getSiteLogoUrl } from '~/lib/media'
import { getSiteSettings } from '~/services/adminApi'
import {
  hasLiveSiteLogoOverride,
  setLiveSiteLogoUrl,
  useLiveSiteLogoUrl,
} from '~/store/siteLogoStore'
import { AdminHeader } from './layout/AdminHeader'
import { AdminSidebar } from './layout/AdminSidebar'
import { resolvePageTitle } from './layout/navConfig'

export function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const navigate = useNavigate()
  const { user, logout } = useAdminAuth()
  const { unseenOrdersCount, unreadNotificationsCount } = useAdminLive()
  const { showToast } = useToastActions()

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileMenuMounted, setMobileMenuMounted] = useState(false)
  const [mobileMenuVisible, setMobileMenuVisible] = useState(false)
  useBodyScrollLock(mobileMenuOpen || mobileMenuMounted)

  useEffect(() => {
    if (mobileMenuOpen) {
      setMobileMenuMounted(true)
      let raf2 = 0
      // Double RAF ensures the initial off-screen transform paints before transitioning in.
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setMobileMenuVisible(true))
      })
      return () => {
        cancelAnimationFrame(raf1)
        if (raf2) cancelAnimationFrame(raf2)
      }
    }
    setMobileMenuVisible(false)
    const timer = window.setTimeout(() => setMobileMenuMounted(false), 300)
    return () => window.clearTimeout(timer)
  }, [mobileMenuOpen])

  const [productsMenuOpen, setProductsMenuOpen] = useState(
    () =>
      pathname.startsWith('/admin/products') ||
      pathname.startsWith('/admin/categories') ||
      pathname === '/admin',
  )
  const [pagesMenuOpen, setPagesMenuOpen] = useState(
    () => pathname.startsWith('/admin/about') || pathname.startsWith('/admin/contact'),
  )
  const liveLogoUrl = useLiveSiteLogoUrl()
  const [failedLogoSrc, setFailedLogoSrc] = useState<string | null>(null)

  useEffect(() => {
    if (hasLiveSiteLogoOverride()) return
    let cancelled = false
    void getSiteSettings()
      .then((data) => {
        if (!cancelled) {
          setLiveSiteLogoUrl(getSiteLogoUrl(data))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const resolvedLogoSrc = liveLogoUrl || null
  const showSidebarLogo = Boolean(resolvedLogoSrc && failedLogoSrc !== resolvedLogoSrc)
  const isDashboard = pathname === '/admin' || pathname === '/admin/'
  const pageTitle = resolvePageTitle(pathname)

  const handleLogout = async () => {
    await logout()
    showToast('Դուք դուրս եկաք ադմին պանելից', 'Ելք', 'info')
    void navigate({ to: '/admin/login' })
  }

  const sidebarElement = (
    <AdminSidebar
      pathname={pathname}
      isDashboard={isDashboard}
      resolvedLogoSrc={resolvedLogoSrc}
      showSidebarLogo={showSidebarLogo}
      onLogoError={setFailedLogoSrc}
      productsMenuOpen={productsMenuOpen}
      onToggleProductsMenu={() => setProductsMenuOpen((prev) => !prev)}
      pagesMenuOpen={pagesMenuOpen}
      onTogglePagesMenu={() => setPagesMenuOpen((prev) => !prev)}
      unseenOrdersCount={unseenOrdersCount}
      unreadNotificationsCount={unreadNotificationsCount}
      onCloseMobile={() => setMobileMenuOpen(false)}
      onLogout={() => void handleLogout()}
    />
  )

  return (
    <div className="admin-shell flex min-h-screen bg-[#F4F7FA] text-[#1E293B]">
      <aside className="hidden w-[252px] shrink-0 border-r border-[#E5E7EB] bg-white shadow-[4px_0_24px_rgba(15,23,42,0.03)] lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarElement}
      </aside>

      {mobileMenuMounted && (
        <div
          data-lenis-prevent
          className={`fixed inset-0 z-50 overscroll-none lg:hidden ${
            mobileMenuVisible ? '' : 'pointer-events-none'
          }`}
        >
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className={`fixed -inset-y-40 inset-x-0 touch-none transition-[background-color,backdrop-filter,-webkit-backdrop-filter] duration-300 ease-out ${
              mobileMenuVisible
                ? 'bg-[#1A2433]/40 backdrop-blur-[2px]'
                : 'bg-[#1A2433]/0 backdrop-blur-[0px]'
            }`}
          />
          <aside
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 h-full w-[264px] overflow-y-auto overscroll-contain border-r border-[#E5E7EB] bg-white shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
              mobileMenuVisible ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            {sidebarElement}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          isDashboard={isDashboard}
          pageTitle={pageTitle}
          userName={user?.name}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="w-full min-w-0 flex-1 px-3 pt-2 pb-8 sm:px-6 lg:px-8">
          <div key={pathname} className="admin-page-enter">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
