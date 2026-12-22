import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { shopStore } from '~/store/shopStore'
import type { AboutInfo, Category, StoreContact } from '~/types/shop'

export interface StoreConfigValue {
  categories: Category[]
  contact: StoreContact | null
  about?: AboutInfo | null
  logoUrl?: string | null
  turnstileEnabled?: boolean | null
  turnstileSiteKey?: string | null
}

const StoreConfigContext = createContext<StoreConfigValue>({
  categories: [],
  contact: null,
  about: null,
  logoUrl: null,
  turnstileEnabled: null,
  turnstileSiteKey: null,
})

export function StoreConfigProvider({
  value,
  children,
}: {
  value: StoreConfigValue
  children: ReactNode
}) {
  useEffect(() => {
    shopStore.configureFromContact(value.contact)
  }, [value.contact])

  return (
    <StoreConfigContext.Provider value={value}>
      {children}
    </StoreConfigContext.Provider>
  )
}

export function useStoreConfig(): StoreConfigValue {
  return useContext(StoreConfigContext)
}
