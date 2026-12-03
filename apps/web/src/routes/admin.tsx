import { useEffect } from 'react'
import {
  Outlet,
  createFileRoute,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router'
import { AdminLayout } from '~/components/admin/AdminLayout'
import { AdminLoaderView } from '~/components/admin/AdminPageReveal'
import { AdminAuthProvider, useAdminAuth } from '~/context/AdminAuthContext'
import adminCss from '~/styles/admin.css?url'

export const Route = createFileRoute('/admin')({
  head: () => ({
    links: [{ rel: 'stylesheet', href: adminCss }],
    meta: [
      { title: 'Plus-Minus | Ադմին պանել' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: AdminRouteRoot,
})

function AdminRouteRoot() {
  return (
    <AdminAuthProvider>
      <AdminGuard />
    </AdminAuthProvider>
  )
}

function AdminGuard() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const href = useRouterState({ select: (s) => s.location.href })
  const navigate = useNavigate()
  const { user, loading } = useAdminAuth()

  const isLoginPage = pathname === '/admin/login' || pathname === '/admin/login/'

  useEffect(() => {
    if (isLoginPage || loading) return
    if (!user || user.role !== 'admin') {
      const safeRedirect =
        href.startsWith('/admin') && !href.startsWith('//') && !href.startsWith('/admin/login')
          ? href
          : undefined
      void navigate({
        to: '/admin/login',
        search: safeRedirect ? { redirect: safeRedirect } : {},
        replace: true,
      })
    }
  }, [isLoginPage, loading, user, navigate, href])

  if (isLoginPage) {
    return <Outlet />
  }

  if (loading || !user || user.role !== 'admin') {
    return <AdminLoaderView label="Բեռնվում է ադմին պանելը..." fullScreen />
  }

  return (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  )
}
