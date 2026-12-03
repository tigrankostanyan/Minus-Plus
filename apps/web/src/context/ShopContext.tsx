import { useEffect, type ReactNode } from 'react'
import { useToastActions } from '~/context/ToastContext'
import { shopStore } from '~/store/shopStore'

export type { PlaceOrderInput } from '~/store/shopStore'

export function ShopProvider({ children }: { children: ReactNode }) {
  const { pushToast, showToast } = useToastActions()

  useEffect(() => {
    shopStore.setToastBridge({ pushToast, showToast })
    shopStore.hydrate()

    const onStorage = (e: StorageEvent) => {
      shopStore.syncFromStorageKey(e.key)
    }
    window.addEventListener('storage', onStorage)

    return () => {
      window.removeEventListener('storage', onStorage)
      shopStore.setToastBridge(null)
    }
  }, [pushToast, showToast])

  return <>{children}</>
}
