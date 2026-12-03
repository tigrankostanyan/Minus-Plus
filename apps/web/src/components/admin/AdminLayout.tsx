import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import {
  Bell,
  ChevronDown,
  ExternalLink,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  Package,
  Percent,
  Search,
  Settings,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import logoImg from '~/assets/logo.webp'
import { StatusPill, formatAdminDate } from '~/components/admin/AdminUi'
import { getOrderStatusTone } from '~/components/admin/OrderDetailModal'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { getOrderStatusLabel } from '~/constants/orders'
import { useAdminAuth, useAdminLive } from '~/context/AdminAuthContext'
import { useToastActions } from '~/context/ToastContext'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import { getSiteLogoUrl } from '~/lib/media'
import { getSiteSettings } from '~/services/adminApi'
import {
  hasLiveSiteLogoOverride,
  setLiveSiteLogoUrl,
  useLiveSiteLogoUrl,
} from '~/store/siteLogoStore'
import { formatDram } from '~/utils/format'
import { SEARCH_MAX_LENGTH } from '~/utils/searchValidation'

const ROUTE_TITLES: Array<{ prefix: string; title: string; exact?: boolean }> = [
  { prefix: '/admin', title: 'Վահանակ', exact: true },
  { prefix: '/admin/products', title: 'Ապրանքներ' },
  { prefix: '/admin/categories', title: 'Կատեգորիաներ' },
  { prefix: '/admin/orders', title: 'Վաճառք և պատվերներ' },
  { prefix: '/admin/discounts', title: 'Զեղչեր և ակցիաներ' },
  { prefix: '/admin/customers', title: 'Հաճախորդներ' },
  { prefix: '/admin/notifications', title: 'Ծանուցումներ' },
  { prefix: '/admin/settings', title: 'Կարգավորումներ' },
]

function resolvePageTitle(pathname: string): string {
  const match = ROUTE_TITLES.find((item) =>
    item.exact ? pathname === item.prefix : pathname.startsWith(item.prefix),
  )
  return match?.title ?? 'Ադմին պանել'
}

function getArmenianGreeting(): string {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'Բարի լույս'
  if (hour >= 12 && hour < 18) return 'Բարի օր'
  return 'Բարի երեկո'
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const navigate = useNavigate()
  const { user, logout } = useAdminAuth()
  const {
    badges,
    recentOrders,
    unseenOrdersCount,
    unreadNotificationsCount,
    dismissedNotificationOrderIds,
    markNotificationsSeen,
    dismissNotificationOrder,
    dismissAllNotificationOrders,
  } = useAdminLive()
  const { showToast } = useToastActions()

  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false)
  const notifContainerRef = useRef<HTMLDivElement>(null)

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileMenuMounted, setMobileMenuMounted] = useState(false)
  const [mobileMenuVisible, setMobileMenuVisible] = useState(false)
  useBodyScrollLock(mobileMenuOpen || mobileMenuMounted)

  useEffect(() => {
    if (mobileMenuOpen) {
      setMobileMenuMounted(true)
      let raf2 = 0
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
  const [quickSearch, setQuickSearch] = useState('')
  const [quickShaking, setQuickShaking] = useState(false)
  const quickSearchInputRef = useRef<HTMLInputElement>(null)
  const {
    error: quickSearchError,
    shakeKey: quickSearchShakeKey,
    clearError: clearQuickSearchError,
    sanitizeChange: sanitizeQuickSearchChange,
    sanitizeBlur: sanitizeQuickSearchBlur,
    validateSubmit: validateQuickSearchSubmit,
  } = useSearchValidation({ mode: 'default' })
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

  const resolvedLogoSrc = liveLogoUrl || logoImg
  const sidebarLogoSrc = failedLogoSrc === resolvedLogoSrc ? logoImg : resolvedLogoSrc

  const isDashboard = pathname === '/admin' || pathname === '/admin/'
  const pageTitle = resolvePageTitle(pathname)
  const dismissedNotifSet = new Set(dismissedNotificationOrderIds)
  const popoverOrders = recentOrders.filter(
    (o) => o.status !== 'CANCELLED' && !dismissedNotifSet.has(o.id),
  )

  useEffect(() => {
    if (!notifPopoverOpen) return
    markNotificationsSeen(popoverOrders.map((o) => o.id))
  }, [notifPopoverOpen, markNotificationsSeen, popoverOrders.length])

  useEffect(() => {
    if (!notifPopoverOpen) return
    const handlePointerDown = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifPopoverOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifPopoverOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [notifPopoverOpen])

  useEffect(() => {
    if (quickSearchShakeKey === 0) return
    setQuickShaking(true)
    const timer = window.setTimeout(() => setQuickShaking(false), 340)
    return () => window.clearTimeout(timer)
  }, [quickSearchShakeKey])

  const handleQuickSearch = (e: FormEvent) => {
    e.preventDefault()
    const q = validateQuickSearchSubmit(quickSearch, quickSearchInputRef)
    if (!q) return
    clearQuickSearchError()
    setQuickSearch(q)
    void navigate({
      to: '/admin/products',
      search: { q },
    })
  }

  const handleLogout = async () => {
    await logout()
    showToast('Դուք դուրս եկաք ադմին պանելից', 'Ելք', 'info')
    void navigate({ to: '/admin/login' })
  }

  const isProductsGroupActive =
    pathname.startsWith('/admin/products') || pathname.startsWith('/admin/categories')

  const navLinkClass = (active: boolean) =>
    `relative flex items-center justify-between gap-2.5 rounded-xl px-4 py-2.5 text-[13.5px] outline-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[#10B981]/35 active:scale-[0.985] ${
      active
        ? 'bg-[#F0FDF7] font-bold text-[#059669]'
        : 'font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
    }`

  const subLinkClass = (active: boolean) =>
    `relative block rounded-xl py-2 pr-3 pl-11 text-[13px] outline-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-[#10B981]/35 active:scale-[0.985] ${
      active
        ? 'bg-[#F0FDF7] font-bold text-[#059669]'
        : 'font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
    }`

  const activeBar = (
    <span
      aria-hidden="true"
      className="absolute top-1/2 left-0 h-6 w-[4px] -translate-y-1/2 rounded-r-full bg-[#10B981]"
    />
  )

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-[76px] shrink-0 items-center justify-between px-6">
        <Link
          to="/admin"
          onClick={() => setMobileMenuOpen(false)}
          className="inline-flex items-center gap-2.5"
        >
          <img
            src={sidebarLogoSrc}
            alt="Plus-Minus"
            onError={() => {
              if (sidebarLogoSrc !== logoImg) setFailedLogoSrc(resolvedLogoSrc)
            }}
            className="h-9 w-auto object-contain select-none"
          />
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-xl p-1.5 text-[#64748B] hover:bg-[#F1F5F9] lg:hidden"
          aria-label="Փակել մենյուն"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        <Link
          to="/admin"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass(isDashboard)}
        >
          {isDashboard && activeBar}
          <span className="flex items-center gap-3">
            <LayoutGrid className="h-[18px] w-[18px] shrink-0" />
            <span>Վահանակ</span>
          </span>
        </Link>

        <div>
          <button
            type="button"
            aria-expanded={productsMenuOpen}
            onClick={() => setProductsMenuOpen((prev) => !prev)}
            className={`w-full ${navLinkClass(isProductsGroupActive)}`}
          >
            {isProductsGroupActive && activeBar}
            <span className="flex items-center gap-3">
              <Package className="h-[18px] w-[18px] shrink-0" />
              <span>Ապրանքներ</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[#94A3B8] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                productsMenuOpen ? 'rotate-180 text-[#059669]' : ''
              }`}
            />
          </button>

          <div
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              productsMenuOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <div className="mt-1 space-y-0.5 pt-0.5">
                <Link
                  to="/admin/products"
                  tabIndex={productsMenuOpen ? 0 : -1}
                  onClick={() => setMobileMenuOpen(false)}
                  className={subLinkClass(pathname.startsWith('/admin/products'))}
                >
                  Ապրանքների ցանկ
                </Link>
                <Link
                  to="/admin/categories"
                  tabIndex={productsMenuOpen ? 0 : -1}
                  onClick={() => setMobileMenuOpen(false)}
                  className={subLinkClass(pathname.startsWith('/admin/categories'))}
                >
                  Կատեգորիաներ
                </Link>
              </div>
            </div>
          </div>
        </div>

        <Link
          to="/admin/orders"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass(pathname.startsWith('/admin/orders'))}
        >
          {pathname.startsWith('/admin/orders') && activeBar}
          <span className="flex items-center gap-3">
            <Tag className="h-[18px] w-[18px] shrink-0" />
            <span>Պատվերներ</span>
          </span>
          {unseenOrdersCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#10B981] px-1.5 text-[11px] font-bold text-white">
              {unseenOrdersCount}
            </span>
          )}
        </Link>

        <Link
          to="/admin/discounts"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass(pathname.startsWith('/admin/discounts'))}
        >
          {pathname.startsWith('/admin/discounts') && activeBar}
          <span className="flex items-center gap-3">
            <Percent className="h-[18px] w-[18px] shrink-0" />
            <span>Զեղչեր և ակցիաներ</span>
          </span>
        </Link>

        <Link
          to="/admin/customers"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass(pathname.startsWith('/admin/customers'))}
        >
          {pathname.startsWith('/admin/customers') && activeBar}
          <span className="flex items-center gap-3">
            <Users className="h-[18px] w-[18px] shrink-0" />
            <span>Հաճախորդներ</span>
          </span>
        </Link>

        <Link
          to="/admin/notifications"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass(pathname.startsWith('/admin/notifications'))}
        >
          {pathname.startsWith('/admin/notifications') && activeBar}
          <span className="flex items-center gap-3">
            <Bell className="h-[18px] w-[18px] shrink-0" />
            <span>Ծանուցումներ</span>
          </span>
          {unreadNotificationsCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#10B981] px-1.5 text-[11px] font-bold text-white">
              {unreadNotificationsCount}
            </span>
          )}
        </Link>

        <Link
          to="/admin/settings"
          onClick={() => setMobileMenuOpen(false)}
          className={navLinkClass(pathname.startsWith('/admin/settings'))}
        >
          {pathname.startsWith('/admin/settings') && activeBar}
          <span className="flex items-center gap-3">
            <Settings className="h-[18px] w-[18px] shrink-0" />
            <span>Կարգավորումներ</span>
          </span>
        </Link>
      </nav>

      <div className="shrink-0 space-y-1 border-t border-[#F1F5F9] p-4">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#059669]"
        >
          <span>Դիտել խանութը</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Դուրս գալ</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="admin-shell flex min-h-screen bg-[#F4F7FA] text-[#1E293B]">
      <aside className="hidden w-[252px] shrink-0 border-r border-[#EEF2F6] bg-white shadow-[4px_0_24px_rgba(15,23,42,0.03)] lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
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
            className={`fixed -inset-y-40 inset-x-0 touch-none transition-all duration-300 ease-out ${
              mobileMenuVisible
                ? 'bg-[#0F172A]/40 opacity-100 backdrop-blur-[2px]'
                : 'bg-[#0F172A]/0 opacity-0 backdrop-blur-none'
            }`}
          />
          <aside
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 h-full w-[264px] overflow-y-auto overscroll-contain border-r border-[#EEF2F6] bg-white shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
              mobileMenuVisible ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between gap-4 border-b border-[#EEF2F6]/80 bg-[#F4F7FA]/[0.97] px-5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Բացել մենյուն"
              className="rounded-xl bg-white p-2.5 text-[#475569] shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:text-[#0F172A] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1
              suppressHydrationWarning
              className="truncate text-lg font-extrabold tracking-tight text-[#1E293B] sm:text-[22px]"
            >
              {isDashboard
                ? `${getArmenianGreeting()}, ${user?.name || 'Ադմին'} 👋`
                : pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <form
              onSubmit={handleQuickSearch}
              className={`relative hidden md:block ${quickShaking ? 'search-shake' : ''}`}
            >
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                ref={quickSearchInputRef}
                id="admin-quick-search"
                name="q"
                type="text"
                maxLength={SEARCH_MAX_LENGTH}
                aria-label="Փնտրել ապրանքներ"
                aria-invalid={Boolean(quickSearchError)}
                value={quickSearch}
                onBlur={() => sanitizeQuickSearchBlur(quickSearch, setQuickSearch)}
                onChange={(e) => sanitizeQuickSearchChange(e.target.value, setQuickSearch)}
                placeholder="Փնտրել ապրանքներ..."
                className={`w-60 rounded-2xl border bg-white py-2.5 pr-4 pl-10 text-xs font-medium text-[#1E293B] shadow-[0_2px_12px_rgba(15,23,42,0.04)] outline-none transition-all placeholder:text-[#94A3B8] lg:w-72 ${
                  quickSearchError
                    ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                    : 'border-[#EEF2F6] focus:border-[#10B981]'
                }`}
              />
              <SearchValidationAlert
                message={quickSearchError}
                className="right-0 left-auto w-max max-w-xs"
              />
            </form>

            <div ref={notifContainerRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifPopoverOpen((prev) => !prev)}
                aria-label="Ծանուցումներ"
                aria-expanded={notifPopoverOpen}
                aria-haspopup="dialog"
                className={`relative flex h-10 w-10 items-center justify-center rounded-full border bg-white shadow-[0_2px_10px_rgba(15,23,42,0.05)] transition-colors ${
                  notifPopoverOpen
                    ? 'border-[#10B981] text-[#059669]'
                    : 'border-[#EEF2F6] text-[#475569] hover:text-[#059669]'
                }`}
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-[#10B981] ring-2 ring-white" />
                )}
              </button>

              {notifPopoverOpen && (
                <div
                  role="dialog"
                  aria-label="Ծանուցումների պատուհան"
                  className="absolute right-0 z-50 mt-2.5 w-[320px] overflow-hidden rounded-2xl border border-[#EEF2F6] bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] sm:w-[370px]"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-[#10B981]" />
                      <span className="text-xs font-extrabold text-[#0F172A]">Ծանուցումներ</span>
                      {popoverOrders.length > 0 && (
                        <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                          {popoverOrders.length}
                        </span>
                      )}
                    </div>
                    {popoverOrders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          dismissAllNotificationOrders(popoverOrders.map((o) => o.id))
                          showToast('Ծանուցումները մաքրվեցին')
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#64748B] transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Մաքրել բոլորը</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 divide-y divide-[#F1F5F9] overflow-y-auto">
                    {popoverOrders.length === 0 && badges.totalMessages === 0 ? (
                      <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                        <Bell className="h-6 w-6 text-[#CBD5E1]" />
                        <p className="mt-2 text-xs font-semibold text-[#64748B]">
                          Նոր ծանուցումներ չկան
                        </p>
                      </div>
                    ) : (
                      <>
                        {popoverOrders.map((o) => (
                          <div
                            key={o.id}
                            className="flex items-start justify-between gap-2 px-4 py-3 transition-colors hover:bg-[#F8FAFC]"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setNotifPopoverOpen(false)
                                void navigate({
                                  to: '/admin/orders',
                                  search: { order: o.orderNumber },
                                })
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-[#0F172A]">
                                  #{o.orderNumber}
                                </span>
                                <StatusPill tone={getOrderStatusTone(o.status)}>
                                  {getOrderStatusLabel(o.status)}
                                </StatusPill>
                              </div>
                              <p className="mt-1 truncate text-[11px] text-[#64748B]">
                                {o.customerName} · {formatDram(o.total)}
                              </p>
                              <p className="mt-0.5 text-[10.5px] text-[#94A3B8]">
                                {formatAdminDate(o.createdAt)}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                dismissNotificationOrder(o.id)
                              }}
                              aria-label="Մաքրել ծանուցումը"
                              title="Մաքրել"
                              className="shrink-0 rounded-lg p-1 text-[#94A3B8] transition-colors hover:bg-rose-50 hover:text-rose-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                        {badges.totalMessages > 0 && (
                          <Link
                            to="/admin/notifications"
                            onClick={() => setNotifPopoverOpen(false)}
                            className="flex items-center justify-between gap-2 px-4 py-3 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
                          >
                            <span className="inline-flex items-center gap-2">
                              <Mail className="h-3.5 w-3.5 text-[#10B981]" />
                              <span>Հաճախորդների հաղորդագրություններ</span>
                            </span>
                            <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-bold text-[#059669]">
                              {badges.totalMessages}
                            </span>
                          </Link>
                        )}
                      </>
                    )}
                  </div>

                  <div className="border-t border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5 text-center">
                    <Link
                      to="/admin/notifications"
                      onClick={() => setNotifPopoverOpen(false)}
                      className="text-xs font-bold text-[#059669] hover:underline"
                    >
                      Դիտել բոլոր ծանուցումները
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/admin/settings"
              title={user?.name || 'Ադմին'}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#10C971] to-[#059E56] text-xs font-extrabold text-white shadow-[0_6px_14px_-4px_rgba(16,185,129,0.5)] transition-transform hover:scale-105"
            >
              {(user?.name || 'Ա').slice(0, 1).toUpperCase()}
            </Link>
          </div>
        </header>

        <main className="w-full flex-1 px-5 pt-2 pb-8 sm:px-6 lg:px-8">
          <div key={pathname} className="admin-page-enter">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
