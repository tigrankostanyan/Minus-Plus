import { Link } from '@tanstack/react-router'
import {
  Bell,
  ChevronDown,
  ExternalLink,
  FileText,
  LayoutGrid,
  LogOut,
  Package,
  Percent,
  Settings,
  Tag,
  Users,
  X,
} from 'lucide-react'
import { navLinkClass, subLinkClass } from './navConfig'

interface AdminSidebarProps {
  pathname: string
  isDashboard: boolean
  resolvedLogoSrc: string | null
  showSidebarLogo: boolean
  onLogoError: (src: string) => void
  productsMenuOpen: boolean
  onToggleProductsMenu: () => void
  pagesMenuOpen: boolean
  onTogglePagesMenu: () => void
  unseenOrdersCount: number
  unreadNotificationsCount: number
  onCloseMobile: () => void
  onLogout: () => void
}

const activeBar = (
  <span
    aria-hidden="true"
    className="absolute top-1/2 left-0 h-6 w-[4px] -translate-y-1/2 rounded-r-full bg-[#10B468]"
  />
)

export function AdminSidebar({
  pathname,
  isDashboard,
  resolvedLogoSrc,
  showSidebarLogo,
  onLogoError,
  productsMenuOpen,
  onToggleProductsMenu,
  pagesMenuOpen,
  onTogglePagesMenu,
  unseenOrdersCount,
  unreadNotificationsCount,
  onCloseMobile,
  onLogout,
}: AdminSidebarProps) {
  const isProductsGroupActive =
    pathname.startsWith('/admin/products') || pathname.startsWith('/admin/categories')
  const isPagesGroupActive =
    pathname.startsWith('/admin/about') || pathname.startsWith('/admin/contact')

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-[76px] shrink-0 items-center justify-between px-6">
        <Link
          to="/admin"
          onClick={onCloseMobile}
          className="inline-flex items-center gap-2.5"
        >
          {showSidebarLogo ? (
            <img
              src={resolvedLogoSrc!}
              alt="Plus-Minus"
              onError={() => {
                if (resolvedLogoSrc) onLogoError(resolvedLogoSrc)
              }}
              className="h-9 w-auto object-contain select-none"
            />
          ) : (
            <span className="select-none text-lg font-extrabold tracking-[-0.03em] text-[#0E9F5A]">
              Plus-Minus
            </span>
          )}
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] lg:hidden"
          aria-label="Փակել մենյուն"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        <Link to="/admin" onClick={onCloseMobile} className={navLinkClass(isDashboard)}>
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
            onClick={onToggleProductsMenu}
            className={`w-full ${navLinkClass(isProductsGroupActive)}`}
          >
            {isProductsGroupActive && activeBar}
            <span className="flex items-center gap-3">
              <Package className="h-[18px] w-[18px] shrink-0" />
              <span>Ապրանքներ</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[#94A3B8] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                productsMenuOpen ? 'rotate-180 text-[#0E9F5A]' : ''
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
                  onClick={onCloseMobile}
                  className={subLinkClass(pathname.startsWith('/admin/products'))}
                >
                  Ապրանքների ցանկ
                </Link>
                <Link
                  to="/admin/categories"
                  tabIndex={productsMenuOpen ? 0 : -1}
                  onClick={onCloseMobile}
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
          onClick={onCloseMobile}
          className={navLinkClass(pathname.startsWith('/admin/orders'))}
        >
          {pathname.startsWith('/admin/orders') && activeBar}
          <span className="flex items-center gap-3">
            <Tag className="h-[18px] w-[18px] shrink-0" />
            <span>Պատվերներ</span>
          </span>
          {unseenOrdersCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-lg bg-[#10B468] px-1.5 text-[11px] font-bold text-white">
              {unseenOrdersCount}
            </span>
          )}
        </Link>

        <Link
          to="/admin/discounts"
          onClick={onCloseMobile}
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
          onClick={onCloseMobile}
          className={navLinkClass(pathname.startsWith('/admin/customers'))}
        >
          {pathname.startsWith('/admin/customers') && activeBar}
          <span className="flex items-center gap-3">
            <Users className="h-[18px] w-[18px] shrink-0" />
            <span>Հաճախորդներ</span>
          </span>
        </Link>

        <div>
          <button
            type="button"
            aria-expanded={pagesMenuOpen}
            onClick={onTogglePagesMenu}
            className={`w-full ${navLinkClass(isPagesGroupActive)}`}
          >
            {isPagesGroupActive && activeBar}
            <span className="flex items-center gap-3">
              <FileText className="h-[18px] w-[18px] shrink-0" />
              <span>Էջեր</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[#94A3B8] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                pagesMenuOpen ? 'rotate-180 text-[#0E9F5A]' : ''
              }`}
            />
          </button>

          <div
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              pagesMenuOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <div className="mt-1 space-y-0.5 pt-0.5">
                <Link
                  to="/admin/about"
                  tabIndex={pagesMenuOpen ? 0 : -1}
                  onClick={onCloseMobile}
                  className={subLinkClass(pathname.startsWith('/admin/about'))}
                >
                  Մեր մասին
                </Link>
                <Link
                  to="/admin/contact"
                  tabIndex={pagesMenuOpen ? 0 : -1}
                  onClick={onCloseMobile}
                  className={subLinkClass(pathname.startsWith('/admin/contact'))}
                >
                  Կոնտակտ և առաքում
                </Link>
              </div>
            </div>
          </div>
        </div>

        <Link
          to="/admin/notifications"
          onClick={onCloseMobile}
          className={navLinkClass(pathname.startsWith('/admin/notifications'))}
        >
          {pathname.startsWith('/admin/notifications') && activeBar}
          <span className="flex items-center gap-3">
            <Bell className="h-[18px] w-[18px] shrink-0" />
            <span>Ծանուցումներ</span>
          </span>
          {unreadNotificationsCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-lg bg-[#10B468] px-1.5 text-[11px] font-bold text-white">
              {unreadNotificationsCount}
            </span>
          )}
        </Link>

        <Link
          to="/admin/settings"
          onClick={onCloseMobile}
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
          className="flex items-center justify-between rounded-lg px-3.5 py-2.5 text-xs font-semibold text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#0E9F5A]"
        >
          <span>Դիտել խանութը</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Դուրս գալ</span>
        </button>
      </div>
    </div>
  )
}
