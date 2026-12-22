import { Link } from '@tanstack/react-router'
import { Menu } from 'lucide-react'
import { AdminNotificationsBell } from './AdminNotificationsBell'
import { getArmenianGreeting } from './navConfig'

interface AdminHeaderProps {
  isDashboard: boolean
  pageTitle: string
  userName?: string
  onOpenMobileMenu: () => void
}

export function AdminHeader({
  isDashboard,
  pageTitle,
  userName,
  onOpenMobileMenu,
}: AdminHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between gap-4 border-b border-[#E5E7EB]/80 bg-[#F4F7FA]/[0.97] px-5 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Բացել մենյուն"
          className="rounded-lg bg-white p-2.5 text-[#475569] shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:text-[#1A2433] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1
          suppressHydrationWarning
          className="truncate text-lg font-extrabold tracking-tight text-[#1E293B] sm:text-[22px]"
        >
          {isDashboard ? `${getArmenianGreeting()}, ${userName || 'Ադմին'} 👋` : pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <AdminNotificationsBell />
        <Link
          to="/admin/settings"
          title={userName || 'Ադմին'}
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-[#1FD37F] to-[#0E9F5A] text-xs font-extrabold text-white shadow-[0_6px_14px_-4px_rgba(16,185,129,0.5)] transition-transform hover:scale-105"
        >
          {(userName || 'Ա').slice(0, 1).toUpperCase()}
        </Link>
      </div>
    </header>
  )
}
