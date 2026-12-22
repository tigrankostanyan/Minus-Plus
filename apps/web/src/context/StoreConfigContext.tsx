import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { DEFAULT_BACKEND_SITE_IMAGES } from '~/lib/media'
import { shopStore } from '~/store/shopStore'
import type { AboutInfo, Category, SiteImagesMap, StoreContact } from '~/types/shop'

export interface StoreConfigValue {
  categories: Category[]
  contact: StoreContact | null
  about?: AboutInfo | null
  logoUrl?: string | null
  siteImages: SiteImagesMap
  turnstileEnabled?: boolean | null
  turnstileSiteKey?: string | null
}

const StoreConfigContext = createContext<StoreConfigValue>({
  categories: [],
  contact: null,
  about: null,
  logoUrl: DEFAULT_BACKEND_SITE_IMAGES.logo,
  siteImages: DEFAULT_BACKEND_SITE_IMAGES,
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
