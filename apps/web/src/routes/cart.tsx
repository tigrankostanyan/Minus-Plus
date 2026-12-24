import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { AlertCircle, ArrowLeft, RefreshCw, ShoppingBag, Trash2 } from 'lucide-react'
import { CartItemRow } from '~/components/cart/CartItemRow'
import { CartSummaryCard } from '~/components/cart/CartSummaryCard'
import {
  useCartCount,
  useCartEntriesCount,
  useCartIdsKey,
  useCartItems,
  useCartSyncStatus,
  useShopActions,
  useShopHydrated,
} from '~/hooks/useShopStore'
import { shopStore } from '~/store/shopStore'
import { buildCanonicalUrl } from '~/utils/canonical'

const CheckoutModal = lazy(() =>
  import('~/components/cart/CheckoutModal').then((m) => ({ default: m.CheckoutModal })),
)

export const Route = createFileRoute('/cart')({
  head: () => ({
    meta: [
      { title: 'Իմ զամբյուղը | Plus-Minus' },
      {
        name: 'description',
        content: 'Ձեր գնումների զամբյուղը և պատվերի արագ ձևակերպումը Plus-Minus առցանց սուպերմարկետում։',
      },
    ],
    links: [
      { rel: 'canonical', href: buildCanonicalUrl('/cart') },
    ],
  }),
  component: CartPage,
})

const CheckoutOpenActionContext = createContext<() => void>(() => {})
const CheckoutTriggerRefContext = createContext<RefObject<HTMLButtonElement | null> | undefined>(
  undefined,
)
const CheckoutStateContext = createContext<{ open: boolean; hasOpened: boolean; close: () => void }>({
  open: false,
  hasOpened: false,
  close: () => {},
})

function CartCheckoutHost() {
  const { open, hasOpened, close } = useContext(CheckoutStateContext)
  const triggerRef = useContext(CheckoutTriggerRefContext)
  if (!hasOpened) return null
  return (
    <Suspense fallback={null}>
      <CheckoutModal open={open} onClose={close} returnFocusRef={triggerRef} />
    </Suspense>
  )
}

function CartCheckoutProvider({ children }: { children: ReactNode }) {
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [hasOpenedCheckout, setHasOpenedCheckout] = useState(false)
  const checkoutTriggerRef = useRef<HTMLButtonElement | null>(null)
  const openCheckout = useCallback(() => {
    setHasOpenedCheckout(true)
    setCheckoutOpen(true)
  }, [])
  const closeCheckout = useCallback(() => setCheckoutOpen(false), [])
  const modalState = useMemo(
    () => ({ open: checkoutOpen, hasOpened: hasOpenedCheckout, close: closeCheckout }),
    [checkoutOpen, hasOpenedCheckout, closeCheckout],
  )

  return (
    <CheckoutOpenActionContext.Provider value={openCheckout}>
      <CheckoutTriggerRefContext.Provider value={checkoutTriggerRef}>
        <CheckoutStateContext.Provider value={modalState}>
          {children}
          {/* Keep modal host mounted outside cart emptiness checks so confirmation survives cart clear */}
          <CartCheckoutHost />
        </CheckoutStateContext.Provider>
      </CheckoutTriggerRefContext.Provider>
    </CheckoutOpenActionContext.Provider>
  )
}

function CartLoadingSkeleton() {
  return (
    <div role="status" className="grid grid-cols-1 gap-7 lg:grid-cols-12" aria-busy="true" aria-label="Բեռնվում է զամբյուղը">
      <div className="min-w-0 space-y-3 lg:col-span-8">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="flex animate-pulse items-center justify-between gap-4 rounded-2xl border border-[#ECECEC] bg-white p-4"
          >
            <div className="flex flex-1 items-center gap-4">
              <div className="h-16 w-16 shrink-0 rounded-xl bg-gray-100 sm:h-20 sm:w-24" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-2/3 rounded-md bg-gray-100" />
                <div className="h-3 w-1/3 rounded-md bg-gray-100" />
                <div className="h-3.5 w-1/4 rounded-md bg-gray-100" />
              </div>
            </div>
            <div className="hidden h-9 w-28 rounded-xl bg-gray-100 sm:block" />
          </div>
        ))}
      </div>
      <div className="min-w-0 lg:col-span-4">
        <div className="animate-pulse space-y-4 rounded-2xl border border-[#ECECEC] bg-white p-6">
          <div className="h-5 w-1/2 rounded-md bg-gray-100" />
          <div className="h-14 w-full rounded-xl bg-gray-100" />
          <div className="space-y-2 pt-2">
            <div className="h-4 w-full rounded-md bg-gray-100" />
            <div className="h-4 w-full rounded-md bg-gray-100" />
            <div className="h-5 w-full rounded-md bg-gray-100" />
          </div>
          <div className="h-12 w-full rounded-xl bg-gray-100" />
        </div>
      </div>
    </div>
  )
}

function CartPageContent() {
  const hydrated = useShopHydrated()
  const cart = useCartItems()
  const cartCount = useCartCount()
  const cartEntriesCount = useCartEntriesCount()
  const cartIdsKey = useCartIdsKey()
  const syncStatus = useCartSyncStatus()
  const { clearCart } = useShopActions()
  const openCheckout = useContext(CheckoutOpenActionContext)
  const checkoutTriggerRef = useContext(CheckoutTriggerRefContext)
  const [openSwipeKey, setOpenSwipeKey] = useState<string | null>(null)
  const hasInitialSyncRef = useRef(false)

  useEffect(() => {
    if (!hydrated) return
    const force = !hasInitialSyncRef.current
    hasInitialSyncRef.current = true
    void shopStore.syncCartFromServer({ force })
  }, [hydrated, cartIdsKey])

  const handleSwipeOpenChange = useCallback((rowKey: string, open: boolean) => {
    setOpenSwipeKey(open ? rowKey : null)
  }, [])

  const isLoading =
    !hydrated ||
    (cartEntriesCount > 0 &&
      (syncStatus === 'idle' || syncStatus === 'loading') &&
      cart.length === 0)
  const isError =
    hydrated && cartEntriesCount > 0 && syncStatus === 'error' && cart.length === 0
  const isPartialSyncError = hydrated && syncStatus === 'error' && cart.length > 0

  return (
    <div className="container-pm py-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#1E2F3B] sm:text-2xl md:text-3xl">
            Իմ զամբյուղը
          </h1>
          <p className="mt-1 text-sm text-[#47525A]">
            Ակտիվ ապրանքներ՝ <strong className="text-[#0E9F5A]">{cartCount}</strong> հատ
            {cart.length > 0 && (
              <span className="ml-2 text-xs text-[#47525A] sm:hidden">
                · Սահեցրեք ձախ՝ ջնջելու համար
              </span>
            )}
          </p>
        </div>

        {cart.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#ECECEC] bg-white px-3.5 py-2 text-xs font-semibold text-[#47525A] transition-colors hover:border-rose-200 hover:bg-rose-50/50 hover:text-rose-500"
          >
            <Trash2 className="h-4 w-4" />
            <span>Դատարկել զամբյուղը</span>
          </button>
        )}
      </div>

      {isLoading ? (
        <CartLoadingSkeleton />
      ) : isError ? (
        <div className="rounded-3xl border border-rose-200 bg-white px-4 py-14 text-center sm:px-6 sm:py-16">
          <AlertCircle className="mx-auto h-14 w-14 text-rose-500" />
          <h2 className="mt-4 text-xl font-extrabold text-[#253D4E]">
            Չհաջողվեց բեռնել զամբյուղի տվյալները սերվերից
          </h2>
          <p className="mt-2 text-sm text-[#47525A]">
            Ստուգեք ինտերնետ կապը և փորձեք կրկին թարմացնել ապրանքների ցանկը։
          </p>
          <button
            type="button"
            onClick={() => void shopStore.syncCartFromServer({ force: true })}
            className="btn-primary mt-6 px-6 py-3 text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Կրկին փորձել</span>
          </button>
        </div>
      ) : cart.length === 0 ? (
        <div className="rounded-3xl border border-[#ECECEC] bg-white px-4 py-14 text-center sm:px-6 sm:py-16">
          <ShoppingBag className="mx-auto h-14 w-14 text-[#0E9F5A]" />
          <h2 className="mt-4 text-xl font-extrabold text-[#253D4E]">Ձեր զամբյուղը դատարկ է</h2>
          <p className="mt-2 text-sm text-[#47525A]">
            Ավելացրեք ապրանքներ մեր տեսականուց՝ պատվեր ձևակերպելու համար։
          </p>
          <Link to="/shop" className="btn-primary mt-6 px-6 py-3 text-sm">
            Անցնել խանութ
          </Link>
        </div>
      ) : (
        <>
          {isPartialSyncError && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900"
            >
              <span>Զամբյուղի որոշ ապրանքներ չհաջողվեց թարմացնել սերվերից։</span>
              <button
                type="button"
                onClick={() => void shopStore.syncCartFromServer({ force: true })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Թարմացնել</span>
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          <div className="min-w-0 space-y-2.5 sm:space-y-3 lg:col-span-8">
            {cart.map((item) => {
              const rowKey = item.variantId
                ? `${item.product.id}::${item.selectedPack}::${item.variantId}`
                : `${item.product.id}::${item.selectedPack}`
              return (
                <CartItemRow
                  key={rowKey}
                  rowKey={rowKey}
                  item={item}
                  swipeOpen={openSwipeKey === rowKey}
                  onSwipeOpenChange={handleSwipeOpenChange}
                />
              )
            })}
            <div className="pt-2">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 text-xs font-bold text-[#0E9F5A] hover:underline"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Շարունակել գնումները</span>
              </Link>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-4">
            <CartSummaryCard onCheckout={openCheckout} checkoutButtonRef={checkoutTriggerRef} />
          </div>
        </div>
        </>
      )}
    </div>
  )
}

function CartPage() {
  return (
    <CartCheckoutProvider>
      <CartPageContent />
    </CartCheckoutProvider>
  )
}
