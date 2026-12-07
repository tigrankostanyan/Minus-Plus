import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useRouterState,
} from '@tanstack/react-router'
import { CategoryNavBar } from '~/components/layout/CategoryNavBar'
import { Footer } from '~/components/layout/Footer'
import { MainHeader } from '~/components/layout/MainHeader'
import { MobileBottomNav } from '~/components/layout/MobileBottomNav'
import { OfflineGuard, useNetworkStatus } from '~/components/layout/OfflineGuard'
import { ServiceHighlights } from '~/components/layout/ServiceHighlights'
import { ToastNotification } from '~/components/layout/ToastNotification'
import { TopUtilityBar } from '~/components/layout/TopUtilityBar'
import { ShopProvider } from '~/context/ShopContext'
import { StoreConfigProvider, useStoreConfig } from '~/context/StoreConfigContext'
import { ToastProvider } from '~/context/ToastContext'
import { useSmoothScroll } from '~/hooks/useSmoothScroll'
import { loadRootLayoutData } from '~/services/productService'
import { useInfoModalTab } from '~/store/infoModalStore'
import appCss from '~/styles/app.css?url'

const LazyInfoModal = lazy(() =>
  import('~/components/layout/InfoModal').then((m) => ({ default: m.InfoModal })),
)

const SITE_DESCRIPTION =
  'Plus-Minus առցանց սուպերմարկետ՝ թարմ կաթնամթերք, միրգ, բանջարեղեն, հացաբուլկեղեն և օրգանական մթերքներ արագ առաքմամբ Ք․ Արթիկում և հարակից համայնքներում։'
const GOOGLE_FONT_URL =
  'https://fonts.googleapis.com/css2?family=Noto+Sans+Armenian:wght@400..800&display=swap'

export const Route = createRootRoute({
  staleTime: 5 * 60_000,
  loader: () => loadRootLayoutData(),
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      { title: 'Plus-Minus | Առցանց սուպերմարկետ և թարմ մթերք' },
      { name: 'description', content: SITE_DESCRIPTION },
      { name: 'theme-color', content: '#3BB77E' },
      { property: 'og:type', content: 'website' },
      { property: 'og:locale', content: 'hy_AM' },
      { property: 'og:site_name', content: 'Plus-Minus Սուպերմարկետ' },
      { property: 'og:title', content: 'Plus-Minus | Առցանց սուպերմարկետ և թարմ մթերք' },
      { property: 'og:description', content: SITE_DESCRIPTION },
      { property: 'og:image', content: '/logo.png' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: 'Plus-Minus | Առցանց սուպերմարկետ և թարմ մթերք' },
      { name: 'twitter:description', content: SITE_DESCRIPTION },
      { name: 'twitter:image', content: '/logo.png' },
    ],
    links: [
      { rel: 'icon', type: 'image/png', href: '/favicon.png' },
      { rel: 'apple-touch-icon', href: '/favicon.png' },
      { rel: 'dns-prefetch', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFoundPage,
  errorComponent: GlobalErrorPage,
})

function RootComponent() {
  const { categories, contact, logoUrl } = Route.useLoaderData()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const isAdminRoute = pathname.startsWith('/admin')
  const storeConfigValue = useMemo(
    () => ({ categories, contact, logoUrl }),
    [categories, contact, logoUrl],
  )

  useEffect(() => {
    if (!document.querySelector('link[data-pm-font="noto"]')) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = GOOGLE_FONT_URL
      link.setAttribute('data-pm-font', 'noto')
      document.head.appendChild(link)
    }
    if (!document.querySelector('link[rel="manifest"]')) {
      const manifestLink = document.createElement('link')
      manifestLink.rel = 'manifest'
      manifestLink.href = '/site.webmanifest'
      document.head.appendChild(manifestLink)
    }
  }, [])

  return (
    <RootDocument>
      <ToastProvider>
        {isAdminRoute ? (
          <>
            <div className="min-h-screen bg-[#F4F7FA] text-[#1E293B]">
              <Outlet />
            </div>
            <ToastNotification />
          </>
        ) : (
          <ShopProvider>
            <StoreConfigProvider value={storeConfigValue}>
              <AppShell />
            </StoreConfigProvider>
          </ShopProvider>
        )}
      </ToastProvider>
    </RootDocument>
  )
}

function RouteProgressBar() {
  const isPending = useRouterState({ select: (s) => s.status === 'pending' })
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!isPending) {
      setVisible(false)
      return
    }
    const timer = window.setTimeout(() => {
      setVisible(true)
    }, 120)
    return () => window.clearTimeout(timer)
  }, [isPending])

  if (!visible) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] overflow-hidden"
    >
      <div className="pm-route-progress h-full w-full bg-gradient-to-r from-[#3BB77E] via-[#29A56C] to-[#1B7A4E]" />
    </div>
  )
}

function PageOutlet() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const isPending = useRouterState({ select: (s) => s.status === 'pending' })
  const initialPathnameRef = useRef(pathname)
  const hasNavigatedRef = useRef(false)
  const [showPendingFade, setShowPendingFade] = useState(false)

  if (pathname !== initialPathnameRef.current) {
    hasNavigatedRef.current = true
  }

  useEffect(() => {
    if (!isPending) {
      setShowPendingFade(false)
      return
    }
    const timer = window.setTimeout(() => {
      setShowPendingFade(true)
    }, 120)
    return () => window.clearTimeout(timer)
  }, [isPending])

  return (
    <div
      className={`transition-opacity duration-200 ease-out ${
        showPendingFade ? 'opacity-70' : 'opacity-100'
      }`}
    >
      <div key={pathname} className={hasNavigatedRef.current ? 'pm-page-enter' : undefined}>
        <Outlet />
      </div>
    </div>
  )
}

function InfoModalHost() {
  const tab = useInfoModalTab()
  const [hasOpened, setHasOpened] = useState(Boolean(tab))

  useEffect(() => {
    if (tab && !hasOpened) {
      setHasOpened(true)
    }
  }, [tab, hasOpened])

  if (!hasOpened && !tab) return null

  return (
    <Suspense fallback={null}>
      <LazyInfoModal />
    </Suspense>
  )
}

function AppShell() {
  useSmoothScroll()
  const { isOnline, checkConnection } = useNetworkStatus()
  const { categories } = useStoreConfig()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const hideServiceHighlights = pathname === '/about' || pathname === '/delivery'

  return (
    <>
      <RouteProgressBar />
      <div
        inert={!isOnline}
        className={`flex min-h-screen flex-col bg-white pb-[calc(5rem+env(safe-area-inset-bottom))] text-[#253D4E] min-[576px]:pb-0 ${
          !isOnline ? 'pointer-events-none select-none' : ''
        }`}
      >
        <TopUtilityBar />
        <MainHeader categories={categories} />
        <CategoryNavBar categories={categories} />
        <main className="flex-1">
          <PageOutlet />
        </main>
        {!hideServiceHighlights && <ServiceHighlights />}
        <Footer categories={categories} />
        <MobileBottomNav />
        <InfoModalHost />
      </div>
      <ToastNotification />
      <OfflineGuard isOnline={isOnline} onRetry={checkConnection} />
    </>
  )
}

function NotFoundPage() {
  return (
    <div className="container-pm flex min-h-[60dvh] flex-col items-center justify-center py-16 text-center">
      <p className="text-5xl font-extrabold text-[#18754B]">404</p>
      <h1 className="mt-3 text-2xl font-extrabold text-[#253D4E]">Էջը չի գտնվել</h1>
      <p className="mt-2 text-sm text-[#59656E]">
        Ձեր փնտրած էջը տեղափոխվել է կամ գոյություն չունի։
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary px-6 py-3 text-sm">
          Վերադառնալ գլխավոր էջ
        </Link>
        <Link to="/shop" className="btn-milk px-6 py-3 text-sm">
          Դիտել տեսականին
        </Link>
      </div>
    </div>
  )
}

function GlobalErrorPage({ reset }: { error: unknown; reset: () => void }) {
  return (
    <RootDocument>
      <div className="container-pm flex min-h-[100dvh] flex-col items-center justify-center py-12 text-center">
        <p className="text-4xl font-extrabold text-rose-600">Սխալ</p>
        <h1 className="mt-3 text-2xl font-extrabold text-[#253D4E]">
          Տեղի է ունեցել տեխնիկական խնդիր
        </h1>
        <p className="mt-2 text-sm text-[#59656E]">
          Խնդրում ենք թարմացնել էջը կամ վերադառնալ գլխավոր էջ։
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => reset()} className="btn-primary px-6 py-3 text-sm">
            Կրկին փորձել
          </button>
          <Link to="/" className="btn-milk px-6 py-3 text-sm">
            Գլխավոր էջ
          </Link>
        </div>
      </div>
    </RootDocument>
  )
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="hy">
      <head>
        <HeadContent />
        <noscript>
          <link rel="stylesheet" href={GOOGLE_FONT_URL} />
        </noscript>
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
