import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'

const CheckoutModal = lazy(() =>
  import('~/components/cart/CheckoutModal').then((m) => ({ default: m.CheckoutModal })),
)

export const CheckoutOpenActionContext = createContext<() => void>(() => {})
export const CheckoutTriggerRefContext = createContext<RefObject<HTMLButtonElement | null> | undefined>(
  undefined,
)
export const CheckoutStateContext = createContext<{ open: boolean; hasOpened: boolean; close: () => void }>({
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

export function CartCheckoutProvider({ children }: { children: ReactNode }) {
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

export function CartLoadingSkeleton() {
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
